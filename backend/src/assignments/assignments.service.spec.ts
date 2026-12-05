import { describe, expect, it, jest } from '@jest/globals';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Types } from 'mongoose';
import { AssignmentStatus } from './assignment-status.enum';
import { AssignmentsService } from './assignments.service';

const ownerId = new Types.ObjectId();
const sitterId = new Types.ObjectId();

function entry(task: string, date: string) {
  return {
    _id: new Types.ObjectId(),
    date: new Date(date),
    authorId: sitterId,
    task,
    notes: '',
  };
}

function makeAssignment(
  status: AssignmentStatus,
  careLog: ReturnType<typeof entry>[] = [],
) {
  return {
    _id: new Types.ObjectId(),
    ownerId,
    sitterId,
    status,
    careLog,
  };
}

type Assignment = ReturnType<typeof makeAssignment>;

/**
 * Lažen model: findOne vrne varstvo samo udeležencu (kot pogoj $or v servisu),
 * findOneAndUpdate vrne podano posodobljeno varstvo.
 */
function setup(
  assignment: Assignment | null,
  updated: Assignment | null = assignment,
) {
  const model = {
    findOne: jest.fn((filter: { $or: { ownerId?: Types.ObjectId; sitterId?: Types.ObjectId }[] }) => {
      const user = filter.$or[0].ownerId;
      const isParticipant =
        assignment !== null &&
        (assignment.ownerId.equals(user!) || assignment.sitterId.equals(user!));
      return { exec: async () => (isParticipant ? assignment : null) };
    }),
    findOneAndUpdate: jest.fn((..._args: unknown[]) => ({ exec: async () => updated })),
  };
  const service = new AssignmentsService(model as never, {} as never, {} as never);
  return { model, service };
}

const today = new Date().toISOString().slice(0, 10);

describe('Dnevnik oskrbe – service', () => {
  it('dodeljeni varuh med varstvom doda vnos, avtor je prijavljeni varuh, vrne se posodobljen dnevnik', async () => {
    const assignment = makeAssignment(AssignmentStatus.InProgress);
    const updated = { ...assignment, careLog: [entry('Zalivanje', today)] };
    const { model, service } = setup(assignment, updated);

    const result = await service.addCareLogEntry(
      assignment._id.toString(),
      sitterId.toString(),
      { date: today, task: 'Zalivanje', notes: 'Vse v redu' },
    );

    expect(model.findOneAndUpdate).toHaveBeenCalledWith(
      { _id: assignment._id, sitterId, status: AssignmentStatus.InProgress },
      {
        $push: {
          careLog: {
            date: new Date(today),
            authorId: sitterId,
            task: 'Zalivanje',
            notes: 'Vse v redu',
          },
        },
      },
      { new: true },
    );
    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({ task: 'Zalivanje', authorId: sitterId.toString() });
  });

  it('lastnik varstva ne more dodati vnosa', async () => {
    const assignment = makeAssignment(AssignmentStatus.InProgress);
    const { model, service } = setup(assignment);

    await expect(
      service.addCareLogEntry(assignment._id.toString(), ownerId.toString(), {
        date: today,
        task: 'Zalivanje',
      }),
    ).rejects.toThrow(ForbiddenException);
    expect(model.findOneAndUpdate).not.toHaveBeenCalled();
  });

  it('tuj uporabnik dnevnika ne vidi in vanj ne more pisati, neveljaven ID prav tako', async () => {
    const assignment = makeAssignment(AssignmentStatus.InProgress);
    const { service } = setup(assignment);
    const stranger = new Types.ObjectId().toString();
    const id = assignment._id.toString();

    await expect(service.getCareLog(id, stranger)).rejects.toThrow(NotFoundException);
    await expect(
      service.addCareLogEntry(id, stranger, { date: today, task: 'Zalivanje' }),
    ).rejects.toThrow(NotFoundException);
    await expect(service.getCareLog('ni-id', sitterId.toString())).rejects.toThrow(
      NotFoundException,
    );
  });

  it('vnosa ni mogoče dodati, ko je varstvo vrnjeno ali potrjeno', async () => {
    for (const status of [AssignmentStatus.Returned, AssignmentStatus.Confirmed]) {
      const assignment = makeAssignment(status);
      const { model, service } = setup(assignment);

      await expect(
        service.addCareLogEntry(assignment._id.toString(), sitterId.toString(), {
          date: today,
          task: 'Zalivanje',
        }),
      ).rejects.toThrow(ConflictException);
      expect(model.findOneAndUpdate).not.toHaveBeenCalled();
    }
  });

  it('če se status medtem spremeni, se vnos zavrne', async () => {
    const assignment = makeAssignment(AssignmentStatus.InProgress);
    const { service } = setup(assignment, null);

    await expect(
      service.addCareLogEntry(assignment._id.toString(), sitterId.toString(), {
        date: today,
        task: 'Zalivanje',
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('vnos z datumom v prihodnosti se zavrne', async () => {
    const assignment = makeAssignment(AssignmentStatus.InProgress);
    const { model, service } = setup(assignment);
    const tomorrow = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000)
      .toISOString()
      .slice(0, 10);

    await expect(
      service.addCareLogEntry(assignment._id.toString(), sitterId.toString(), {
        date: tomorrow,
        task: 'Zalivanje',
      }),
    ).rejects.toThrow(BadRequestException);
    expect(model.findOneAndUpdate).not.toHaveBeenCalled();
  });

  it('lastnik in dodeljeni varuh dobita vse vnose kronološko', async () => {
    const assignment = makeAssignment(AssignmentStatus.Returned, [
      entry('Gnojenje', '2026-12-03'),
      entry('Zalivanje', '2026-12-01'),
    ]);
    const { service } = setup(assignment);
    const id = assignment._id.toString();

    for (const userId of [ownerId, sitterId]) {
      const log = await service.getCareLog(id, userId.toString());
      expect(log.map((e) => e.task)).toEqual(['Zalivanje', 'Gnojenje']);
    }
  });

  it('prazen dnevnik vrne prazen seznam', async () => {
    const assignment = makeAssignment(AssignmentStatus.InProgress);
    const { service } = setup(assignment);

    expect(
      await service.getCareLog(assignment._id.toString(), ownerId.toString()),
    ).toEqual([]);
  });
});

function makeFullAssignment(status: AssignmentStatus) {
  const _id = new Types.ObjectId();
  return {
    _id,
    id: _id.toString(),
    ownerId,
    sitterId,
    status,
    city: 'Ljubljana',
    startDate: new Date('2026-12-10'),
    endDate: new Date('2026-12-20'),
    plantIds: [] as unknown[],
    applicants: [sitterId],
    careLog: [],
    returnConfirmedAt: null,
    createdAt: new Date('2026-12-01'),
  };
}

type FullAssignment = ReturnType<typeof makeFullAssignment>;

/**
 * Lažen model za prehode: findOne vrne varstvo samo udeležencu, findOneAndUpdate
 * podpira verigo .populate().exec() (kot v transition() in apply()), findById vrne varstvo.
 */
function setupCancel(
  assignment: FullAssignment,
  updated: FullAssignment | null = assignment,
) {
  const model = {
    findOne: jest.fn((filter: { $or: { ownerId?: Types.ObjectId }[] }) => {
      const user = filter.$or[0].ownerId!;
      const isParticipant =
        assignment.ownerId.equals(user) || assignment.sitterId.equals(user);
      return { exec: async () => (isParticipant ? assignment : null) };
    }),
    findOneAndUpdate: jest.fn((..._args: unknown[]) => ({
      populate: () => ({ exec: async () => updated }),
    })),
    findById: jest.fn(() => ({ exec: async () => assignment })),
  };
  const service = new AssignmentsService(model as never, {} as never, {} as never);
  return { model, service };
}

describe('Preklic varstva – service', () => {
  it('lastnik prekliče sprejeto varstvo, status se spremeni v preklicano', async () => {
    const assignment = makeFullAssignment(AssignmentStatus.Accepted);
    const updated = { ...assignment, status: AssignmentStatus.Cancelled };
    const { model, service } = setupCancel(assignment, updated);

    const result = await service.cancel(assignment.id, ownerId.toString());

    expect(model.findOneAndUpdate).toHaveBeenCalledWith(
      { _id: assignment._id, status: AssignmentStatus.Accepted },
      { $set: { status: AssignmentStatus.Cancelled } },
      { new: true },
    );
    expect(result.status).toBe(AssignmentStatus.Cancelled);
  });

  it('preklic varstva v teku se zavrne s slovenskim sporočilom in ne spremeni statusa', async () => {
    const assignment = makeFullAssignment(AssignmentStatus.InProgress);
    const { model, service } = setupCancel(assignment);

    await expect(service.cancel(assignment.id, ownerId.toString())).rejects.toThrow(
      new ConflictException('Prehod iz »v teku« v »preklicano« ni dovoljen'),
    );
    expect(model.findOneAndUpdate).not.toHaveBeenCalled();
  });

  it('dodeljeni varuh ne more preklicati varstva, tuj uporabnik dobi 404', async () => {
    const assignment = makeFullAssignment(AssignmentStatus.Accepted);
    const { model, service } = setupCancel(assignment);

    await expect(service.cancel(assignment.id, sitterId.toString())).rejects.toThrow(
      ForbiddenException,
    );
    await expect(
      service.cancel(assignment.id, new Types.ObjectId().toString()),
    ).rejects.toThrow(NotFoundException);
    expect(model.findOneAndUpdate).not.toHaveBeenCalled();
  });

  it('na preklicano zahtevo se varuh ne more javiti', async () => {
    const assignment = makeFullAssignment(AssignmentStatus.Cancelled);
    assignment.applicants = [];
    const { model, service } = setupCancel(assignment, null);

    await expect(
      service.apply(assignment.id, new Types.ObjectId().toString()),
    ).rejects.toThrow(new ConflictException('Zahteva ni več odprta za javljanje'));
    expect(model.findOneAndUpdate).toHaveBeenCalledWith(
      expect.objectContaining({ status: AssignmentStatus.Requested }),
      expect.anything(),
      expect.anything(),
    );
  });
});

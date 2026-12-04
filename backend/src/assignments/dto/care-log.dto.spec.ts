import { describe, expect, it } from '@jest/globals';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateCareLogEntryDto } from './care-log.dto';

async function errorsFor(data: object) {
  const dto = plainToInstance(CreateCareLogEntryDto, data);
  const errors = await validate(dto);
  return errors.map((error) => ({
    property: error.property,
    messages: Object.values(error.constraints ?? {}),
  }));
}

describe('Validacija vnosa v dnevnik oskrbe', () => {
  it('sprejme vnos z datumom in opravilom, opombe so neobvezne', async () => {
    expect(await errorsFor({ date: '2026-12-04', task: 'Zalivanje' })).toEqual([]);
    expect(
      await errorsFor({ date: '2026-12-04', task: 'Zalivanje', notes: 'Fikus je žejen' }),
    ).toEqual([]);
  });

  it('zavrne manjkajoč ali neveljaven datum in prazno opravilo s slovenskimi sporočili', async () => {
    expect(await errorsFor({ task: 'Zalivanje' })).toEqual([
      { property: 'date', messages: expect.arrayContaining(['Datum je obvezen']) },
    ]);
    expect(await errorsFor({ date: '4. 12. 2026', task: 'Zalivanje' })).toEqual([
      { property: 'date', messages: ['Vnesite veljaven datum'] },
    ]);
    expect(await errorsFor({ date: '2026-12-04', task: '   ' })).toEqual([
      { property: 'task', messages: ['Opravilo je obvezno'] },
    ]);
  });

  it('zavrne opravilo daljše od 100 znakov in opombe daljše od 1000 znakov', async () => {
    expect(await errorsFor({ date: '2026-12-04', task: 'a'.repeat(101) })).toEqual([
      { property: 'task', messages: ['Opravilo je predolgo (največ 100 znakov)'] },
    ]);
    expect(
      await errorsFor({ date: '2026-12-04', task: 'Zalivanje', notes: 'a'.repeat(1001) }),
    ).toEqual([
      { property: 'notes', messages: ['Opombe so predolge (največ 1000 znakov)'] },
    ]);
  });
});

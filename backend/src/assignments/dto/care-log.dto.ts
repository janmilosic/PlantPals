import { Transform } from 'class-transformer';
import {
  IsDateString,
  IsDefined,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export class CreateCareLogEntryDto {
  @IsDateString({ strict: true }, { message: 'Vnesite veljaven datum' })
  @IsDefined({ message: 'Datum je obvezen' })
  date!: string;

  @Transform(trim)
  @MaxLength(100, { message: 'Opravilo je predolgo (največ 100 znakov)' })
  @IsNotEmpty({ message: 'Opravilo je obvezno' })
  @IsString({ message: 'Opravilo je obvezno' })
  task!: string;

  @IsOptional()
  @Transform(trim)
  @MaxLength(1000, { message: 'Opombe so predolge (največ 1000 znakov)' })
  @IsString({ message: 'Opombe morajo biti besedilo' })
  notes?: string;
}

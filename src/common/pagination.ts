import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, Max, Min } from 'class-validator';

export class PaginationDto {
  @ApiPropertyOptional({ default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page: number = 1;

  @ApiPropertyOptional({ default: 10, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit: number = 10;
}

export class Paginated<T> {
  readonly meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };

  constructor(
    readonly items: T[],
    total: number,
    { page, limit }: PaginationDto,
  ) {
    this.meta = { page, limit, total, totalPages: Math.ceil(total / limit) };
  }
}

/** Cuts one page out of an already filtered and sorted array. */
export function paginate<T, V>(
  all: T[],
  query: PaginationDto,
  toView: (item: T) => V,
) {
  const start = (query.page - 1) * query.limit;
  return new Paginated(
    all.slice(start, start + query.limit).map(toView),
    all.length,
    query,
  );
}

import type { DataFieldDto } from "@open-astra/api-client";

export interface FieldView {
  dataField: DataFieldDto;
  value: unknown;
}

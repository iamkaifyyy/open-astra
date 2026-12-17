import type { OpenAstraEventData } from "./open-astra-event-data";
import { TraceabilityEvent } from "../../../domain/traceability-event";
import { TraceabilityEventType } from "../../../domain/traceability-event-type.enum";
import { TraceabilityEventWrapper } from "../../../domain/traceability-event-wrapper";

export class OpenAstraEvent extends TraceabilityEvent {
  public readonly data: OpenAstraEventData;

  private constructor(data: OpenAstraEventData) {
    super(TraceabilityEventType.OPEN_ASTRA);
    this.data = data;
  }

  static createWithWrapper(data: {
    userId: string;
    itemId: string;
    organizationId: string;
    childData: OpenAstraEventData;
    ip?: string | null | undefined;
    chargeId?: string | null | undefined;
    geolocation?:
      | {
          latitude: string;
          longitude: string;
        }
      | null
      | undefined;
  }): TraceabilityEventWrapper<OpenAstraEvent> {
    return TraceabilityEventWrapper.create({
      type: TraceabilityEventType.OPEN_ASTRA,
      ip: data.ip ?? null,
      userId: data.userId,
      itemId: data.itemId,
      organizationId: data.organizationId,
      chargeId: data.chargeId,
      geolocation: data.geolocation,
      data: new OpenAstraEvent(data.childData),
    });
  }
}

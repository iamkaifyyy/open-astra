import { OpenAstraEvent } from "../open-astra-event";
import { OpenAstraEventData } from "../open-astra-event-data";
import { OpenAstraEventType } from "../open-astra-event-type.enum";

export class ItemCreatedEventData extends OpenAstraEventData {
  public readonly itemId: string;

  private constructor(itemId: string) {
    super();
    this.type = OpenAstraEventType.ITEM_CREATED;
    this.itemId = itemId;
  }

  static createWithWrapper(data: { userId: string; itemId: string; organizationId: string }) {
    return OpenAstraEvent.createWithWrapper({
      userId: data.userId,
      itemId: data.itemId,
      organizationId: data.organizationId,
      childData: new ItemCreatedEventData(data.itemId),
    });
  }
}

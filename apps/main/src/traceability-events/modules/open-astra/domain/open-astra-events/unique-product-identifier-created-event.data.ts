import { OpenAstraEvent } from "../open-astra-event";
import { OpenAstraEventData } from "../open-astra-event-data";
import { OpenAstraEventType } from "../open-astra-event-type.enum";

export class UniqueProductIdentifierCreatedEventData extends OpenAstraEventData {
  public readonly uniqueProductIdentifierId: string;

  private constructor(uniqueProductIdentifierId: string) {
    super();
    this.type = OpenAstraEventType.UNIQUE_PRODUCT_IDENTIFIER_CREATED;
    this.uniqueProductIdentifierId = uniqueProductIdentifierId;
  }

  static createWithWrapper(data: {
    userId: string;
    itemId: string;
    organizationId: string;
    uniqueProductIdentifierId: string;
  }) {
    return OpenAstraEvent.createWithWrapper({
      userId: data.userId,
      itemId: data.itemId,
      organizationId: data.organizationId,
      childData: new UniqueProductIdentifierCreatedEventData(data.uniqueProductIdentifierId),
    });
  }
}

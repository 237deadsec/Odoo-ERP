import { describe, expect, test } from "@odoo/hoot";
import { DataServiceOptions } from "@point_of_sale/app/models/data_service_options";
import "@pos_event/app/models/data_service_options";

describe("pos_event data service options", () => {
    test("event registrations and answers are kept in IndexedDB for paid unsynced orders", () => {
        const options = new DataServiceOptions();
        const registrationCondition = options.databaseTable["event.registration"].condition;
        const answerCondition = options.databaseTable["event.registration.answer"].condition;
        const paidUnsyncedOrder = {
            finalized: true,
            canBeRemovedFromIndexedDB: false,
        };

        expect(
            registrationCondition({
                pos_order_line_id: {
                    order_id: paidUnsyncedOrder,
                },
            })
        ).toBe(false);
        expect(
            answerCondition({
                registration_id: {
                    pos_order_line_id: {
                        order_id: paidUnsyncedOrder,
                    },
                },
            })
        ).toBe(false);
    });

    test("event registrations can be removed from IndexedDB for synced orders", () => {
        const options = new DataServiceOptions();
        const condition = options.databaseTable["event.registration"].condition;
        const paidSyncedOrder = {
            finalized: true,
            canBeRemovedFromIndexedDB: true,
        };

        expect(
            condition({
                pos_order_line_id: {
                    order_id: paidSyncedOrder,
                },
            })
        ).toBe(true);
    });
});

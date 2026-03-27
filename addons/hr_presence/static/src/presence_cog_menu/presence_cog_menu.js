import { Dropdown } from "@web/core/dropdown/dropdown";
import { DropdownItem } from "@web/core/dropdown/dropdown_item";
import { registry } from "@web/core/registry";
import { onWillStart } from "@odoo/owl";
import { Component } from "@odoo/owl";
import { getActionRecords, getPresenceActionItems } from "../views/hooks";
import { useService } from "@web/core/utils/hooks";

const cogMenuRegistry = registry.category("cogMenu");

export class PresenceCogMenu extends Component {
    static template = "hr_presence.PresenceCogMenu";
    static components = { Dropdown, DropdownItem };
    static props = {};

    setup() {
        super.setup();

        this.presenceActionItems = [];
        this.orm = useService('orm');
        this.actionService = useService('action');

        onWillStart(async () => {
            this.records = await getActionRecords(this.orm);
            debugger;
        });
    }

    onItemSelected(item) {
        this.actionService.doAction(item.id);
    }

    get PresenceActionItems() {
        debugger;
        return getPresenceActionItems(null, this.records);
    }
}

cogMenuRegistry.add(
    "presence-cog-menu",
    {
        Component: PresenceCogMenu,
        groupNumber: 40,
        isDisplayed: () => true,               // overridden by exports modules
    },
    { sequence: 1 }
);

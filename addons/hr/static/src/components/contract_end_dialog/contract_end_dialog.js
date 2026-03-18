import { Component, useState } from "@odoo/owl";
import { useService } from "@web/core/utils/hooks";
import { Dialog } from "@web/core/dialog/dialog";
import { Many2XAutocomplete } from "@web/views/fields/relational_utils";

export class ContractEndDialog extends Component {
    static template = "hr.ContractEndDialog";
    static components = { Dialog, Many2XAutocomplete };
    static props = {
        close: Function,
        record: Object,
    };

    setup() {
        this.actionService = useService("action");
        this.orm = useService("orm");
        this.state = useState({
            reason: "correction",
            template: { id: false, name: "" },
        });
        this.onTemplateUpdate = this.onTemplateUpdate.bind(this);
    }

    get contractTemplateDomain() {
        return [["employee_id", "=", false]];
    }

    onTemplateUpdate(records) {
        if (records && records[0]) {
            this.state.template = { id: records[0].id, name: records[0].display_name };
        } else {
            this.state.template = { id: false, name: "" };
        }
    }

    onCorrectContract() {
        this.props.close({ fixed_term: true });
    }

    async onEndCollaboration() {
        const action = await this.orm.call(
            "hr.employee", 
            "action_new_departure", 
            [[this.props.record.resId]],
        );
        action.views = [[false, "form"]];
        action.context = {
            ...(action.context || {}),
            default_dismissal_date: this.props.record.data.contract_date_end,
        };
        
        this.props.close();
        await this.actionService.doAction(action, {
            onClose: async () => {
                await this.props.record.model.load();
            },
        });
    }

    onDiscard() {
        this.props.close({ dismiss : true });
    }

    async onNewContract() {
        const { record } = this.props;
        const version_id = await this.orm.call("hr.employee", "create_version", [
            record.resId,
            {
                date_version: record.data.contract_date_end.plus({ days: 1 }),
                contract_template_id: this.state.template.id || false,
            },
        ]);

        const { specialDataCaches } = this.props.record.model;
        Object.keys(specialDataCaches).forEach((key) => delete specialDataCaches[key]);

        this.props.close();
        await this.props.record.model.load({
            context: {
                ...this.props.record.model.env.searchModel.context,
                version_id,
            },
        });
    }
}

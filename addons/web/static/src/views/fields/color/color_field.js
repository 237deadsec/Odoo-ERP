import { Component } from "@odoo/owl";
import { registry } from "@web/core/registry";
import { standardFieldProps } from "../standard_field_props";

export class ColorField extends Component {
    static template = "web.ColorField";
    static props = {
        ...standardFieldProps,
    };

    get color() {
        return this.props.record.data[this.props.name] || "";
    }

    onChange(ev) {
        const autosave = Boolean(!this.props.record.isInEdition);
        this.props.record.update({ [this.props.name]: ev.target.value }, { save: autosave });
    }
}

export const colorField = {
    component: ColorField,
    supportedTypes: ["char"],
    extractProps(_, dynamicInfo) {
        return {
            readonly: dynamicInfo.readonly,
        };
    },
};

registry.category("fields").add("color", colorField);

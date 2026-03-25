import { BadgesSelectionField, badgesSelectionField } from "@web/views/fields/badges_selection/badges_selection_field";
import { registry } from "@web/core/registry";
import { _t } from "@web/core/l10n/translation";

export class BadgesSelectionFieldAutosave extends BadgesSelectionField {
    static props = {
        ...BadgesSelectionField.props,
        autosave: { type: Boolean, optional: true },
    };

    async onChange(value) {
        // Update the value in the browser's memory
        await this.props.record.update({ [this.props.name]: value });
        // Instantly force a save to the database
        await this.props.record.save();
    }
}

export const badgesSelectionFieldAutosave = {
    ...badgesSelectionField,
    component: BadgesSelectionFieldAutosave,
};

registry.category("fields").add("badges_selection_autosave", badgesSelectionFieldAutosave);

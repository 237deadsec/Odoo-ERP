import { registry } from "@web/core/registry";
import { useService } from "@web/core/utils/hooks";
import { serializeDate } from "@web/core/l10n/dates";
import { formView } from "@web/views/form/form_view";
import { FormController } from "@web/views/form/form_controller";
import { FormRenderer } from "@web/views/form/form_renderer";
import { ContractEndDialog } from "@hr/components/contract_end_dialog/contract_end_dialog";

export class EmployeeFormController extends FormController {
    setup() {
        super.setup();
        this.dialogService = useService("dialog");
    }

    async onWillSaveRecord(record, changes) {
        const contractDateStart = record.data.contract_date_start;
        const contractDateEnd = record.data.contract_date_end;
        const previousContractDateStart = record._values?.contract_date_start;
        const previousContractDateEnd = record._values?.contract_date_end;
        const hasDeparture = record.data.departure_id;

        if (
            previousContractDateStart !== contractDateStart 
            || previousContractDateEnd === contractDateEnd
            || !contractDateEnd
            || hasDeparture
        ) {
            return true;
        }

        return new Promise((resolve) => {
            this.dialogService.add(ContractEndDialog, {
                record: record,
            }, {
                onClose: (updates) => {
                    if (updates) {
                        const discardDateEnd = { contract_date_end: previousContractDateEnd ? serializeDate(previousContractDateEnd) : false };
                        Object.assign(changes, updates.dismiss ? discardDateEnd : updates);
                    }
                    resolve(true);
                },
            });
        });
    }
}

export class EmployeeFormRenderer extends FormRenderer {}

registry.category("views").add("hr_employee_form", {
    ...formView,
    Controller: EmployeeFormController,
    Renderer: EmployeeFormRenderer,
});

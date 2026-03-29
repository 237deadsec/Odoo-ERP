import { onMounted } from "@odoo/owl";
import { ListRenderer } from "@web/views/list/list_renderer";

export class HolidaysListRenderer extends ListRenderer {
    setup() {
        super.setup();
        const today = new Date()
        const currentMonth = today.toLocaleString(sessionStorage.current_lang, { month: 'long' });
        const currentYear = today.getFullYear();

        onMounted(() => {
            const groups = this.rootRef.el.querySelectorAll(".o_group_header");
            groups.forEach(group => {
                if (group.innerText.includes(currentMonth + " " + currentYear)) {
                    group.click();
                }
            });
        });
    }
};

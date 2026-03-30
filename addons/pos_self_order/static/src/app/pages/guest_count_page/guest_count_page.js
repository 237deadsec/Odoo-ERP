import { useState } from "@web/owl2/utils";
import { Component } from "@odoo/owl";
import { useSelfOrder } from "@pos_self_order/app/services/self_order_service";
import { useService } from "@web/core/utils/hooks";
import { Numpad } from "@point_of_sale/app/components/numpad/numpad";
import { _t } from "@web/core/l10n/translation";

export class GuestCountPage extends Component {
    static template = "pos_self_order.GuestCountPage";
    static components = { Numpad };
    static props = {};

    setup() {
        this.selfOrder = useSelfOrder();
        this.selfOrder.isOrder();
        this.router = useService("router");
        this.state = useState({
            guestCount: String(this.selfOrder.currentOrder.customer_count || ""),
        });
    }

    numberClick(key) {
        if (key === "Backspace") {
            this.state.guestCount = this.state.guestCount.slice(0, -1);
            return;
        }
        if (this.state.guestCount.length >= 3) {
            return;
        }
        this.state.guestCount += key;
    }

    confirm() {
        const count = parseInt(this.state.guestCount) || 1;
        this.selfOrder.currentOrder.customer_count = count;
        this.selfOrder.confirmOrder();
    }

    get actionBtnText() {
        return this.selfOrder.hasPaymentMethod() ? _t("Pay") : _t("Order");
    }
}

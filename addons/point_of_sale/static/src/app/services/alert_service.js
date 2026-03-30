import { Component, xml } from "@odoo/owl";
import { registry } from "@web/core/registry";

class Alert extends Component {
    static template = xml`
        <div t-attf-class="alert pos-navbar-height fixed-top py-2 px-1 rounded-0 alert-{{this.props.type}} fade show d-flex align-items-center justify-content-center" role="alert">
            <strong class="flex-grow-1 text-center" t-out="this.props.message" />
            <button t-if="this.props.closable" t-on-click="this.props.onClose" class="btn btn-lg position-absolute end-0"><i class="fa fa-close"/></button>
        </div>
    `;
    static props = {
        message: String,
        type: {
            type: String,
            optional: true,
            validate: (type) => ["info", "warning", "danger", "success"].includes(type),
        },
        onClose: {
            type: Function,
        },
        closable: {
            type: Boolean,
            optional: true,
        },
    };
    static defaultProps = {
        type: "info",
        closable: false,
    };
}

export const alertService = {
    dependencies: ["overlay"],
    start(env, { overlay }) {
        let dismiss = undefined;

        const add = (message, options = {}, overlayOptions = {}) => {
            dismiss?.();
            dismiss = overlay.add(
                Alert,
                {
                    message,
                    ...options,
                    onClose: () => {
                        dismiss?.();
                        options.onClose?.();
                    },
                },
                overlayOptions
            );
        };

        return { add, dismiss: () => dismiss?.() };
    },
};

registry.category("services").add("alert", alertService);

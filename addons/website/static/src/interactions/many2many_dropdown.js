import { Interaction } from "@web/public/interaction";
import { registry } from "@web/core/registry";

export class Many2ManyDropdownInteraction extends Interaction {
    static selector = ".s_website_form_m2m_dropdown";

    dynamicContent = {
        ".dropdown-item": { "t-on-click": this.onDropdownItemClick },
        ".s_website_form_m2m_pill_remove": { "t-on-click": this.onPillRemoveClick },
    };

    setup() {
        this.selectEl = this.el.querySelector("select.s_website_form_input");
        this.pillsContainer = this.el.querySelector(".s_website_form_m2m_pills_container");
        this.pillsContainer.dataset.bsToggle = "dropdown";
        this.pillsContainer.dataset.bsAutoClose = "outside";
        this.bsDropdown = window.Dropdown.getOrCreateInstance(this.pillsContainer);
        this.registerCleanup(() => {
            this.bsDropdown.dispose();
            delete this.pillsContainer.dataset.bsToggle;
            delete this.pillsContainer.dataset.bsAutoClose;
        });
        this.updatePills();
    }

    onDropdownItemClick(ev) {
        ev.preventDefault();
        const itemEl = ev.currentTarget;
        const value = itemEl.dataset.value;
        const checkboxEl = itemEl.querySelector("input[type=checkbox]");
        const option = this.selectEl.querySelector(`option[value="${CSS.escape(value)}"]`);
        if (option) {
            option.selected = !option.selected;
            checkboxEl.checked = option.selected;
        }
        this.updatePills();
        this.selectEl.dispatchEvent(new Event("change", { bubbles: true }));
    }

    onPillRemoveClick(ev) {
        ev.stopPropagation();
        const value = ev.currentTarget.closest(".s_website_form_m2m_pill").dataset.value;
        this.removePill(value);
    }

    updatePills() {
        this.pillsContainer
            .querySelectorAll(".s_website_form_m2m_pill")
            .forEach((el) => el.remove());
        const placeholderEl = this.pillsContainer.querySelector(".s_website_form_m2m_placeholder");
        const selectedOptions = [...this.selectEl.selectedOptions];

        if (selectedOptions.length === 0) {
            if (placeholderEl) {
                placeholderEl.classList.remove("d-none");
            }
        } else {
            if (placeholderEl) {
                placeholderEl.classList.add("d-none");
            }
            for (const option of selectedOptions) {
                const pill = document.createElement("span");
                pill.className = "s_website_form_m2m_pill badge rounded-pill text-bg-primary";
                pill.dataset.value = option.value;

                const text = document.createElement("span");
                text.textContent = option.textContent;
                pill.appendChild(text);

                const removeBtn = document.createElement("i");
                removeBtn.className =
                    "s_website_form_m2m_pill_remove fa fa-times ms-1 cursor-pointer";
                pill.appendChild(removeBtn);

                placeholderEl.insertAdjacentElement("beforebegin", pill);
            }
        }
    }

    removePill(value) {
        const option = this.selectEl.querySelector(`option[value="${CSS.escape(value)}"]`);
        if (option) {
            option.selected = false;
        }
        const dropdownItem = this.el.querySelector(
            `.dropdown-item[data-value="${CSS.escape(value)}"]`
        );
        if (dropdownItem) {
            dropdownItem.querySelector("input[type=checkbox]").checked = false;
        }
        this.updatePills();
        this.selectEl.dispatchEvent(new Event("change", { bubbles: true }));
    }
}

registry
    .category("public.interactions")
    .add("website.many2many_dropdown", Many2ManyDropdownInteraction);

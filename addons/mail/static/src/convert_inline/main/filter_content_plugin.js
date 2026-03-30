import { paragraphRelatedElements } from "@html_editor/utils/dom_info";
import { DIMENSIONS } from "../hooks";
import { Plugin } from "../plugin";
import { registry } from "@web/core/registry";

const { DESKTOP } = DIMENSIONS;
const BLOCKED_PSEUDO_CLASSES = new Set([
    "active",
    "focus",
    "focus-within",
    "hover",
    "link",
    "target",
    "visited",
]);
const INDIRECT_CSS_PROPERTY_VALUES = new Set([
    "inherit",
    "initial",
    "unset",
    "revert",
    "revert-layer",
]);
const ALLOWED_CSS_DISPLAY_VALUES = new Set(["block", "inline", "inline-block", "none"]);

export class FilterContentPlugin extends Plugin {
    static id = "filterContent";
    static dependencies = ["measurementSnapshot", "responsiveBlock"];
    resources = {
        attribute_rules_processors: [
            [this.provideAttributeRules.bind(this), FilterContentPlugin.id],
        ],
        style_rules_processors: [[this.provideStyleRules.bind(this), FilterContentPlugin.id]],
        is_blocked_rule_selector_predicates: this.blockUserContextSelectors.bind(this),
        should_use_discard_strategy_predicates: this.isInvisible.bind(this),
    };

    blockUserContextSelectors(complexSelector) {
        if (
            complexSelector.simpleSelectorList.some(
                (simpleSelector) =>
                    simpleSelector.prefix === "::" || // Block pseudo-element
                    (simpleSelector.prefix === ":" && // Block user-context-related pseudo-class
                        BLOCKED_PSEUDO_CLASSES.has(simpleSelector.content))
            )
        ) {
            return true;
        }
    }

    // TODO EGGMAIL: evaluate if some classes/data-attributes are used in python
    // and should be allowed. Use a "fix" rule to allow some classes/data-attributes
    /**
     * Remove irrelevant attributes from the sent email to minimize size
     */
    provideAttributeRules(rules) {
        // TODO EGGMAIL: exception for mail-quote data-attributes, and maybe classes
        // use a fix rule in this case
        rules.block(/data-.+/);
        rules.block("class");
        // Inline style must be computed by a strategy Plugin using StyleInfo
        rules.block("style");
    }

    provideStyleRules(rules) {
        this.genericMiscPropertyRules(rules);
        this.genericTextAndFontPropertyRules(rules);
        this.genericBackgroundPropertyRules(rules);
        this.genericSpacingPropertyRules(rules);
        this.genericLayoutPropertyRules(rules);
        this.genericTablePropertyRules(rules);
    }

    genericMiscPropertyRules(rules) {
        rules.block(/.*/, {
            when: ({ propertyValue }) => INDIRECT_CSS_PROPERTY_VALUES.has(propertyValue),
        });
        rules.allow("overflow");
        rules.allow("opacity");
        rules.allow("direction");
    }

    genericTextAndFontPropertyRules(rules) {
        // TODO EGGMAIL: replace regexes by exhaustive string lists? (rules optimization)
        // Avoid text-shadow (poor support)
        // text-decoration is safe but limited (underline mostly)
        rules.allow(/^font(-.*)?$/);
        rules.allow(/^text-(align|decoration|transform|indent)$/);
        rules.allow("line-height");
        rules.allow("letter-spacing");
        rules.allow("word-spacing");
        rules.allow("white-space");
        rules.allow("color");
    }

    genericBackgroundPropertyRules(rules) {
        // TODO EGGMAIL: maybe not restrictive enough
        rules.allow(/^background(-.*)?$/);
    }

    genericSpacingPropertyRules(rules) {
        // TODO EGGMAIL: maybe not restrictive enough (margin not well supported)
        // check if spacing should be handled by geometry only
        // consider box-sizing for paddings&margins -> use values from band/cluster computations
        rules.allow(/^padding(-.*)?$/);
        rules.allow(/^margin(-.*)?$/, {
            when: [
                ({ nodeInfo }) =>
                    paragraphRelatedElements.includes(nodeInfo.referenceNode.nodeName),
                ({ attributeValue }) => attributeValue !== "auto",
            ],
        });
        rules.allow(/^border(-.*)?$/);
        rules.allow(/^border-(collapse|spacing)$/);
        // TODO EGGMAIL: some strategies require that children don't keep their
        // width/height as specified -> investigate how to handle that (hybrid fluid)
        // rules.allow(/^(width|height)$/);
        // rules.allow(/^(max|min)-(width|height)$/);
    }

    genericLayoutPropertyRules(rules) {
        rules.allow("display", {
            when: ({ propertyValue }) => ALLOWED_CSS_DISPLAY_VALUES.has(propertyValue),
        });
        rules.allow("vertical-align");
    }

    genericTablePropertyRules(rules) {
        rules.allow("table-layout");
        rules.allow("border-collapse");
        rules.allow("border-spacing");
        rules.allow("empty-cells");
    }

    genericListPropertyRules(rules) {
        rules.allow(/^list-style(-.*)?$/);
    }

    isInvisible(nodeInfo) {
        let { rect } = this.getLayoutBlock(nodeInfo.referenceNode, DESKTOP) ?? {};
        if (!rect) {
            rect = this.getBoundingClientRect(nodeInfo.referenceNode);
        }
        // TODO EGGMAIL: investigate if some node should bypass this rule
        if (rect && rect.height === 0) {
            return true;
        }
    }
}

registry
    .category("mail-html-conversion-main-plugins")
    .add(FilterContentPlugin.id, FilterContentPlugin);

import { registry } from "@web/core/registry";
import { Plugin } from "../plugin";
import { getImageSrc } from "@html_editor/utils/image";
import { loadImage } from "@html_editor/utils/image_processing";
import { url } from "@web/core/utils/urls";

export class ImagePlugin extends Plugin {
    static id = "image";
    static dependencies = ["measurementSnapshot"];
    resources = {
        on_load_reference_content_handlers: () => this.loadImages(this.config.reference),
        style_rules_processors: [[this.provideStyleRules.bind(this), ImagePlugin.id]],
    };

    /**
     * Return promises for every image to control when they have their final
     * rendered dimensions.
     * Background images do not influence their content dimensions so they don't
     * have to be waited for.
     */
    loadImages(root) {
        const promises = [];
        for (const img of root.querySelectorAll("img")) {
            const src = getImageSrc(img);
            if (src) {
                promises.push(loadImage(src, img));
            }
        }
        return Promise.allSettled(promises);
    }

    /**
     * TODO EGGMAIL: should have been done in python, was done in 18.4
     * investigate why it does not work from 19.0+
     * _replace_local_links does not work
     */
    provideStyleRules(rules) {
        rules.fix("background-image", {
            when: ({ propertyValue, nodeInfo }) => {
                if (!propertyValue.startsWith("url(")) {
                    return false;
                }
                const bgUrl = getImageSrc(nodeInfo.referenceNode);
                if (!bgUrl || !URL.canParse(bgUrl)) {
                    return true;
                }
            },
            how: ({ nodeInfo }) => {
                const bgUrl = getImageSrc(nodeInfo.referenceNode);
                const value = url(bgUrl);
                if (bgUrl && URL.canParse(value)) {
                    return {
                        propertyValue: `url("${value}")`,
                    };
                }
            },
            otherwise: "block",
        });
        // Use a fix rule for image dimensions too
        rules.allow("height", {
            when: ({ propertyValue, nodeInfo }) =>
                propertyValue === "auto" && nodeInfo.referenceNode.nodeName === "IMG",
        });
    }

    /**
     * <i>/<span> fa + circle should be centered properly when the icon is converted into an image
     *
     */
    // TODO EGGMAIL: fontToImg
}

registry.category("mail-html-conversion-core-plugins").add(ImagePlugin.id, ImagePlugin);

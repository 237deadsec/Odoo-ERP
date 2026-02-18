export class PropertyInfo {
    constructor({ value, priority, sequence } = {}) {
        this.value = value;
        this.priority = priority;
        this.sequence = sequence;
    }
    toString() {
        const value = this.value ?? "";
        const priority = this.value && this.priority ? ` ${this.priority}` : "";
        return `${value}${priority}`;
    }
}

/**
 * Inline style representation of an email Element
 */
export class StyleInfo extends Map {
    dirty = true;
    sortedEntries = null;
    getPropertyValue(propertyName) {
        return this.get(propertyName)?.value ?? "";
    }
    getPropertyPriority(propertyName) {
        return this.get(propertyName)?.priority ?? "";
    }
    // The sequence of a propertyInfo determines the order
    // of a property in the inline style string (lower = before)
    getPropertySequence(propertyName) {
        return this.get(propertyName)?.sequence ?? 0;
    }
    setProperty(propertyName, value, priority = "", sequence = 0) {
        return this.set(
            propertyName,
            new PropertyInfo({
                value,
                priority,
                sequence,
            })
        );
    }
    set() {
        this.dirty = true;
        return super.set(...arguments);
    }
    delete() {
        this.dirty = true;
        return super.delete(...arguments);
    }
    clear() {
        this.dirty = true;
        return super.clear(...arguments);
    }
    /**
     * Merge the provided styleInfo assuming the provided
     * properties take precedence at equal sequence and importance
     *
     * @param {StyleInfo} styleInfo
     * @param {number} [sequence]
     */
    merge(styleInfo, sequence) {
        for (const [propertyName, propertyInfo] of styleInfo.entries()) {
            const thisPriority = this.getPropertyPriority(propertyName);
            const thisSequence = this.getPropertySequence(propertyName);
            const priority = styleInfo.getPropertyPriority(propertyName);
            sequence =
                sequence !== undefined ? sequence : styleInfo.getPropertySequence(propertyName);
            if (
                !this.has(propertyName) ||
                (priority && !thisPriority) ||
                (priority === thisPriority && sequence >= thisSequence)
            ) {
                this.set(
                    propertyName,
                    Object.assign(new PropertyInfo(), propertyInfo, {
                        sequence,
                    })
                );
            }
        }
    }
    getSortedEntries() {
        if (this.dirty || !this.sortedEntries) {
            // Sort styleInfo entries by sequence, so that style properties from
            // rules with higher specificity come at the end. This is necessary
            // because e.g. a longhand property with higher specificity should
            // overwrite what a shorthand property with lower specificity defines.
            // Example: in the final inline style, border-radius with sequence 1
            // should be written BEFORE border-top-left-radius with sequence 2.
            this.sortedEntries = [...this.entries()].sort(
                ([, propertyInfoA], [, propertyInfoB]) =>
                    propertyInfoA.sequence - propertyInfoB.sequence
            );
            this.dirty = false;
        }
        return this.sortedEntries;
    }
    getStyle() {
        return Object.fromEntries(
            this.getSortedEntries().map(([propertyName, propertyInfo]) => [
                propertyName,
                propertyInfo.toString(),
            ])
        );
    }
    applyOnElement(element) {
        if (element?.nodeType !== Node.ELEMENT_NODE) {
            return;
        }
        for (const [propertyName] of this.getSortedEntries()) {
            element.style.setProperty(
                propertyName,
                this.getPropertyValue(propertyName),
                this.getPropertyPriority(propertyName)
            );
        }
    }
}

export class ComputedStyle {
    constructor(computedStyleProxy) {
        this.computedStyleProxy = computedStyleProxy;
    }
    getPropertyValue(propertyName) {
        return this.computedStyleProxy[propertyName];
    }
    getPropertyPriority() {
        return "";
    }
}

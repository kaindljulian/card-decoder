import {
    formatValue,
    type Property,
    type PropertyValue,
} from '../domain/cards.ts';

const ATTRIBUTE_ICONS = import.meta.glob<string>('../assets/attributes/*.svg', {
    eager: true,
    query: '?url',
    import: 'default',
});

const PROPERTY_PATHS: Record<Property, string> = {
    frame: 'M6 2h12a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1Zm1.500 4v8h9V6Zm0 10v3h9v-3Z',
    attribute: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm0 3a7 7 0 0 1 0 14Z',
    level: 'm12 1.500 3 7 7.600.700-5.800 5 1.800 7.500L12 17.700l-6.600 4 1.800-7.500-5.800-5 7.600-.700Z',
    type: 'M12 13c3 0 5.500 2.600 5.500 5.300 0 2-1.500 2.700-3 2.700-1 0-1.500-.500-2.500-.500s-1.500.500-2.500.500c-1.500 0-3-.700-3-2.700C6.500 15.600 9 13 12 13ZM5 9a2 2.600 0 1 1 0 5.200A2 2.600 0 0 1 5 9Zm14 0a2 2.600 0 1 1 0 5.200A2 2.600 0 0 1 19 9ZM9 3.500a2 2.800 0 1 1 0 5.600 2 2.800 0 0 1 0-5.600Zm6 0a2 2.800 0 1 1 0 5.600 2 2.800 0 0 1 0-5.600Z',
    atk: 'M21 2v5L10.500 17.500l1.800 1.800-1.800 1.800-2.900-2.900L4 21.800 2.200 20l3.600-3.600-2.900-2.900 1.800-1.800 1.800 1.800L17 3Z',
    def: 'M12 2 3.500 5v6.500c0 5 3.500 8.700 8.500 10.500 5-1.800 8.500-5.500 8.500-10.500V5Z',
};

export function AttributeIcon({
    attribute,
    class: className,
}: {
    attribute: string;
    class?: string;
}) {
    return (
        <img
            src={ATTRIBUTE_ICONS[`../assets/attributes/${attribute}.svg`]}
            alt={attribute}
            class={className}
        />
    );
}

export function PropertyIcon({
    property,
    class: className = 'size-5',
}: {
    property: Property;
    class?: string;
}) {
    return (
        <svg
            viewBox='0 0 24 24'
            fill='currentColor'
            aria-hidden='true'
            class={`shrink-0 ${className}`}
        >
            <path d={PROPERTY_PATHS[property]} />
        </svg>
    );
}

/** A property's value, with the icon or frame color that the card uses for it. */
export function PropertyText({
    property,
    value,
}: {
    property: Property;
    value: PropertyValue | undefined;
}) {
    if (value === undefined) return <span class='opacity-40'>?</span>;
    if (property === 'attribute') {
        return (
            <span class='inline-flex items-center gap-1.5'>
                <AttributeIcon
                    attribute={String(value)}
                    class='size-5 shrink-0'
                />
                <span>{value}</span>
            </span>
        );
    }
    if (property === 'frame') {
        const [base, pendulum] = String(value).split('_');
        return (
            <span class='inline-flex min-w-0 items-center gap-1.5'>
                <span
                    class='frame-swatch'
                    data-frame={base}
                    data-pendulum={pendulum ? '' : undefined}
                />
                <span class='truncate'>{formatValue(property, value)}</span>
            </span>
        );
    }
    return <span>{formatValue(property, value)}</span>;
}

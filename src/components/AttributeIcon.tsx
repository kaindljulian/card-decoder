const icons = import.meta.glob<string>('../assets/attributes/*.svg', {
  eager: true,
  query: '?url',
  import: 'default',
})

export function AttributeIcon({ attribute, class: className }: { attribute: string; class?: string }) {
  return (
    <img src={icons[`../assets/attributes/${attribute}.svg`]} alt={attribute} class={className} />
  )
}

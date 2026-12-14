export function getProjectTypeClass(type: string) {
  return "type-" + type.toLowerCase().replace(/ /g, "-").replace("ё", "е");
}

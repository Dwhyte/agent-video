export const SYSTEM_PROJECT_NAME = 'General'

export function isReservedProjectName(name: string): boolean {
  return name.trim().toLowerCase() === SYSTEM_PROJECT_NAME.toLowerCase()
}

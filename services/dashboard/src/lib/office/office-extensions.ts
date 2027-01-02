/** The extensions of an office: the one that created it, the ones added to it, and the ones it could take. */
export interface InstalledExtension { id: string; name: string; type: string; status: string; manifest?: { office?: unknown } }

/** Mirrors OFFICE_EXTENSION_TYPES in the kernel's flows-service: the kernel refuses the rest. */
const TAKES = ['module', 'channel'];

/** The creator first, then the added ones in the order they were added. An uninstalled one is left out. */
export function officeExtensionRows(installed: InstalledExtension[], owner: string, linked: string[]): Array<InstalledExtension & { owner: boolean }> {
	return [...new Set([owner, ...linked])].flatMap((id) => {
		const x = id ? installed.find((e) => e.id === id) : undefined;
		return x ? [{ ...x, owner: id === owner }] : [];
	});
}

/** Running extensions an office can take and does not have yet, by name. One that brings its own office is not offered. */
export function addableExtensions(installed: InstalledExtension[], owner: string, linked: string[], locale: string): InstalledExtension[] {
	return installed
		.filter((x) => x.status === 'active' && TAKES.includes(x.type) && !x.manifest?.office && x.id !== owner && !linked.includes(x.id))
		.sort((a, b) => a.name.localeCompare(b.name, locale));
}

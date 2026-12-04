import slugifyLib from 'slugify';

export { cn } from 'cn';

export function slugify(text: string): string {
	return slugifyLib(text, { lower: true, strict: true, locale: 'fr' });
}

export function formatTime(minutes: number | null): string {
	if (!minutes) return '-';
	if (minutes < 60) return `${minutes} min`;
	const hours = Math.floor(minutes / 60);
	const mins = minutes % 60;
	return mins > 0 ? `${hours}h${mins}` : `${hours}h`;
}

export function getTotalTime(prepTime: number | null, cookTime: number | null): number | null {
	if (!prepTime && !cookTime) return null;
	return (prepTime || 0) + (cookTime || 0);
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type WithoutChild<T> = T extends { child?: any } ? Omit<T, 'child'> : T;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type WithoutChildren<T> = T extends { children?: any } ? Omit<T, 'children'> : T;
export type WithoutChildrenOrChild<T> = WithoutChildren<WithoutChild<T>>;
export type WithElementRef<T, U extends HTMLElement = HTMLElement> = T & { ref?: U | null };

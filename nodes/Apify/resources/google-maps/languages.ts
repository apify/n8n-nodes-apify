import { ApplicationError } from 'n8n-workflow';

// The Actors' `language` values, from the input schema of both Google Maps Actors (identical lists).
// They reject any other value when the run starts, so the specs check it first.
const LANGUAGES = `
en
af
az
id
ms
bs
ca
cs
da
de
et
es
es-419
eu
fil
fr
gl
hr
zu
is
it
sw
lv
lt
hu
nl
no
uz
pl
pt-BR
pt-PT
ro
sq
sk
sl
fi
sv
vi
tr
el
bg
ky
kk
mk
mn
ru
sr
uk
ka
hy
iw
ur
ar
fa
am
ne
hi
mr
bn
pa
gu
ta
te
kn
ml
si
th
lo
my
km
ko
ja
zh-CN
zh-TW
`
	.trim()
	.split(/\s+/);

/** Google's current code for Hebrew is `he`; the Actors' list still has the legacy `iw`. */
const LANGUAGE_ALIASES: Record<string, string> = { he: 'iw' };

/**
 * The Actor's spelling of the language code the user typed (any case, empty means `en`), or an
 * `ApplicationError` before any run starts when it isn't one the Actor accepts.
 */
export function toLanguageCode(value: unknown): string {
	const requested = String(value ?? '')
		.trim()
		.toLowerCase();
	if (!requested) return 'en';
	const language = LANGUAGES.find(
		(code) => code.toLowerCase() === (LANGUAGE_ALIASES[requested] ?? requested),
	);
	if (!language) {
		throw new ApplicationError(
			`Language "${String(value).trim()}" is not supported. Use a language code such as "en", "de" or "pt-BR"`,
		);
	}
	return language;
}

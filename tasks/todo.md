# Todo — Migration Turso

Voir `tasks/plan.md` pour le contexte complet.

## Phase 0 — Fondations
- [ ] `lib/turso/client.ts` (client libSQL, fichier local en dev / URL+token en prod)
- [ ] `lib/turso/schema.sql` (users, sessions, login_attempts, invites, categories, tags, recipes, recipe_tags)
- [ ] Script de migration de données Postgres → Turso
- [ ] Vérif : schéma s'applique sur un fichier local, insert de test par table

## Phase 1 — Auth core
- [ ] `lib/turso/auth.ts` : hash/verify (scrypt), signIn/signOut, getUser/getProfile/isAdmin
- [ ] Rate limiting login (table `login_attempts`)
- [ ] Cookies httpOnly/secure/sameSite + expiration glissante
- [ ] `proxy.ts` + `lib/turso/proxy.ts` (remplace `lib/supabase/proxy.ts`)
- [ ] `app/(auth)/login/page.tsx` → poste vers `POST /api/auth/login`
- [ ] `POST /api/auth/logout`
- [ ] Vérif manuelle : login ok/ko, page protégée, logout, re-accès bloqué, verrouillage après 6 échecs

## Phase 2 — Admin & compte
- [ ] Table `invites` + `app/api/admin/invite` génère un lien à usage unique
- [ ] `app/(auth)/invite/[token]/page.tsx` (définir mot de passe, consomme le token)
- [ ] `app/api/admin/users/[id]` réécrit (patch rôle / delete), garde-fous auto-modif conservés
- [ ] `app/api/profile/password` : vérif ancien mot de passe via `verifyPassword()`
- [ ] Vérif : invite → accept → login ; changement de rôle ; suppression d'un autre utilisateur

## Phase 3 — Portage des données
- [ ] `app/api/categories`, `app/api/tags` (+ `[id]`)
- [ ] `app/api/recipes` (+ `[id]`, `favorites`, `search-by-ingredients`, `import`)
- [ ] `app/api/menu/generate`, `app/api/menu/favorite`
- [ ] Pages `app/(main)/admin/*`, `app/(main)/profile`, `app/(main)/favorites`, `app/(main)/layout.tsx`
- [ ] Exécution migration des données réelles
- [ ] Vérif : navigation complète de l'app en dev contre Turso

## Phase 4 — Cutover
- [ ] Retirer `@supabase/ssr`, `@supabase/supabase-js`, `lib/supabase/*`
- [ ] `.env.example` → variables Turso
- [ ] Vérifier le sort de `app/api/cron/keep-alive`
- [ ] Mettre à jour `CLAUDE.md`

## Phase 5 — Sécurité (checkpoint final)
- [ ] Revue ciblée cookies / rotation session / rate limiting / tokens d'invite / paramétrage SQL

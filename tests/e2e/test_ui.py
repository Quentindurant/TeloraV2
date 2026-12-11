# Parcours de l'interface dans un vrai navigateur (CI). Prérequis : Next sur 3000,
# tests/e2e/mock.js lancé (API 3001, mandataire 3002). Code de sortie 1 si un contrôle échoue.
# Usage : python3 tests/e2e/test_ui.py [dossier_captures]
import os, sys
from playwright.sync_api import sync_playwright

BASE = os.environ.get('TELORA_URL', 'http://localhost:3002')
URL = BASE + '/clients/11111111-1111-4111-8111-111111111111'
SHOTS = sys.argv[1] if len(sys.argv) > 1 else 'e2e-captures'
os.makedirs(SHOTS, exist_ok=True)
errs, fails = [], []

def check(cond, what):
    print(('OK     ' if cond else 'ÉCHEC  ') + what)
    if not cond: fails.append(what)

with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_page(viewport={'width': 1440, 'height': 900})
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.on('console', lambda m: errs.append('console: ' + m.text) if m.type == 'error' else None)
    shot = lambda n: pg.screenshot(path=os.path.join(SHOTS, n + '.png'), full_page=True)
    pg.goto(URL); pg.wait_for_selector('.rail .mi'); pg.wait_for_timeout(1200)
    check(pg.locator('.mi.soon').count() == 0, 'aucune entrée « bientôt » dans le menu')

    def sub(group, tab=None):
        pg.locator('.rail .mi', has_text=group).click(); pg.wait_for_timeout(300)
        if tab: pg.locator('.sbn button', has_text=tab).click()
        pg.wait_for_timeout(800)

    # ===== Services : brouillon, glisser-déposer, horaires, publication =====
    sub('Features')
    pg.locator('.xhead').first.click(); pg.wait_for_timeout(500)
    pg.locator('.edp .seg button', has_text='30 s').click(); pg.wait_for_timeout(400)
    # l'inspecteur se referme en glissant : on attend la fin de l'animation
    pg.locator('.edf .btn', has_text='Fermer').click(); pg.wait_for_timeout(1200)
    before = pg.locator('.xcard').first.locator('.gmN').count()
    pg.locator('.pac', has_text='Dr Caillaud').first.drag_to(pg.locator('.xcard').first.locator('.xhead')); pg.wait_for_timeout(800)
    after = pg.locator('.xcard').first.locator('.gmN').count()
    check(after == before + 1, f'glisser une personne dans un groupe ({before} puis {after} membres)')
    pg.get_by_role('button', name='Voir les changements').click(); pg.wait_for_timeout(500)
    diff = ' '.join(pg.locator('.pzr').all_inner_texts())
    check('30 s' in diff and 'Dr Caillaud' in diff, f'la liste des changements décrit les modifications ({diff[:120]!r})')
    shot('services_diff')
    sub('Plan d’appel', 'Horaires')
    row = pg.locator('.wt2').nth(5); row.scroll_into_view_if_needed(); pg.wait_for_timeout(300); bb = row.bounding_box()
    pg.mouse.move(bb['x'] + bb['width'] * 9 / 24, bb['y'] + 20); pg.mouse.down()
    pg.mouse.move(bb['x'] + bb['width'] * 12 / 24, bb['y'] + 20, steps=8); pg.mouse.up(); pg.wait_for_timeout(600)
    hb = pg.locator('.wr2').nth(5).locator('.hb').all_inner_texts()
    check(any('09:00' in t for t in hb), f'dessiner une plage horaire à la souris ({hb})')
    pg.get_by_role('button', name='Publier').click(); pg.wait_for_timeout(3500)
    check('publié' in ' '.join(pg.locator('.pbar').all_inner_texts()).lower() or pg.locator('.pbar').count() == 0, 'publication terminée')
    pg.locator('.clbtn').first.click(); pg.wait_for_timeout(300)
    pg.locator('.clp .btn.dang').click(); pg.wait_for_timeout(1000)
    check('undefined' not in ' '.join(pg.locator('.clbar').all_inner_texts()) and pg.locator('.clbar').count() > 0, 'fermer maintenant affiche le bandeau')
    sub('Historique', 'Versions')
    check(pg.locator('.tab2').first.inner_text().strip() != '', 'les versions s’affichent')

    # ===== Exploitation : chaque écran lit les données =====
    tabs = [('Postes', 'À attribuer', 'prov'), ('Postes', 'Touches de fonction', 'keys'), ('Utilisateurs', 'Présence et renvois', 'pres'), ('Utilisateurs', 'Lignes SIP', 'lines'),
            ('Utilisateurs', 'Patron et secrétaire', 'filt'), ('Features', 'Standard', 'sb'), ('Features', 'Interception', 'pick'), ('Services', 'Conférences', 'conf'), ('Services', 'Parking', 'park'),
            ('Services', 'Interphone', 'page'), ('Services', 'Annuaire', 'dir'), ('Services', 'Fax', 'fax'), ('Services', 'Codes de service', 'codes'), ('Activité', 'En direct', 'live'),
            ('Activité', 'Journal d’appels', 'cdr'), ('Activité', 'Enregistrements', 'rec'), ('Activité', 'Rapports', 'stats'), ('Sécurité', 'Droits d’appel', 'perm'),
            ('Sécurité', 'Liste noire', 'block'), ('Sécurité', 'Alertes', 'alerts'), ('Raccordement', None, 'out')]
    for g, t, k in tabs:
        sub(g, t)
        txt = pg.locator('.tab2').first.inner_text()
        check('Lecture dans Wazo' not in txt and 'route ops' not in txt and 'Échec' not in txt, f'écran {k}')
        shot(k)

    # ===== Exploitation : actions =====
    sub('Postes', 'À attribuer')
    r = pg.locator('.hrow', has_text='00:15:65:aa:bb:cc')
    r.locator('select').select_option(label='110 · Ligne libre'); r.get_by_role('button', name='Attribuer').click(); pg.wait_for_timeout(800)
    check(pg.locator('.hrow', has_text='00:15:65:aa:bb:cc').count() == 0, 'attribuer un poste détecté')
    sub('Postes', 'Touches de fonction')
    check(pg.locator('.kN.bad2').count() == 1, 'touche vers le poste lui-même signalée')
    pg.get_by_role('button', name='Ajouter les collègues').click(); pg.wait_for_timeout(900)
    check(pg.locator('.kN.bad2').count() == 0 and pg.locator('.kN').count() == 5, 'touches de supervision générées')
    sub('Utilisateurs', 'Présence et renvois')
    pg.locator('.pcol').nth(0).locator('.pu', has_text='Dr Lefèvre').click(); pg.wait_for_timeout(800)
    check(pg.locator('.pcol').nth(1).locator('.pu', has_text='Dr Lefèvre').count() == 1, 'Ne pas déranger')
    sub('Sécurité', 'Droits d’appel')
    pg.locator('.permN', has_text='International pour la direction').click(); pg.wait_for_timeout(700)
    check('on' in (pg.locator('.permN', has_text='International pour la direction').get_attribute('class') or ''), 'activer un droit d’appel')
    sub('Activité', 'Enregistrements')
    check(pg.locator('.okN', has_text='sortants').is_disabled(), 'enregistrement bloqué sans message d’information')
    pg.locator('.annN select').select_option(label='information-enregistrement'); pg.wait_for_timeout(800)
    pg.locator('.okN', has_text='sortants').click(); pg.wait_for_timeout(800)
    check('on' in (pg.locator('.okN', has_text='sortants').get_attribute('class') or ''), 'enregistrement activé après le message')
    sub('Sécurité', 'Alertes')
    pg.locator('.alN', has_text='plus d’une heure').click(); pg.wait_for_timeout(800)
    check(pg.locator('.tle', has_text='plus d’une heure').count() >= 1, 'alerte activée et détectée')

    # ===== Mobile =====
    pg.set_viewport_size({'width': 390, 'height': 844}); sub('Activité', 'Journal d’appels'); shot('mobile_cdr')
    check(pg.evaluate('document.documentElement.scrollWidth') <= 392, 'pas de défilement horizontal sur mobile')
    b.close()

check(not errs, 'aucune erreur dans la console du navigateur' + (f' ({errs[:3]})' if errs else ''))
print(f'\n{len(fails)} échec(s)')
sys.exit(1 if fails else 0)

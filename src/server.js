const express = require('express');
const multer = require('multer');
const path = require('path');
const nodemailer = require('nodemailer');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;
const PUBLIC_DIR = path.join(__dirname, '..', 'public');

// Maintenance désactivée par défaut. Pour activer : MAINTENANCE_MODE=true dans l'environnement.
const MAINTENANCE_MODE = process.env.MAINTENANCE_MODE === 'true';

function parseDateNaissance(value) {
    const text = String(value || '');
    let match = text.match(/\b(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})\b/);
    if (match) {
        const date = new Date(Number(match[3]), Number(match[2]) - 1, Number(match[1]));
        if (date.getFullYear() === Number(match[3]) && date.getMonth() === Number(match[2]) - 1
            && date.getDate() === Number(match[1])) return date;
        return null;
    }
    match = text.match(/\b(\d{4})[\/.-](\d{1,2})[\/.-](\d{1,2})\b/);
    if (match) {
        const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
        if (date.getFullYear() === Number(match[1]) && date.getMonth() === Number(match[2]) - 1
            && date.getDate() === Number(match[3])) return date;
    }
    return null;
}

function ageFromDate(date) {
    if (!date || Number.isNaN(date.getTime())) return null;
    const now = new Date();
    let age = now.getFullYear() - date.getFullYear();
    const monthDiff = now.getMonth() - date.getMonth();
    if (monthDiff < 0 || (monthDiff === 0 && now.getDate() < date.getDate())) age--;
    return age;
}

function estMajeur(dateText) {
    const age = ageFromDate(parseDateNaissance(dateText));
    return age !== null && age >= 18;
}

function maintenancePage() {
    return `<!DOCTYPE html>
<html lang="fr">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>AESNA - Maintenance</title>
    <meta name="theme-color" content="#1f4f16">
    <link rel="icon" type="image/png" href="/assets/logo.png">
    <link href="https://fonts.googleapis.com/css2?family=Manrope:wght@400;600;700;800&display=swap" rel="stylesheet">
    <style>
        :root { color-scheme: light; }
        * { box-sizing: border-box; }
        body {
            margin: 0;
            min-height: 100vh;
            display: flex;
            align-items: center;
            justify-content: center;
            padding: 24px;
            font-family: 'Manrope', Arial, sans-serif;
            background-image: url('/assets/vanille.jpg');
            background-size: cover;
            background-position: center;
            background-repeat: no-repeat;
        }
        .card {
            width: min(100%, 640px);
            background: rgba(255, 254, 250, 0.72);
            backdrop-filter: blur(16px);
            -webkit-backdrop-filter: blur(16px);
            border: 1px solid rgba(170, 193, 154, 0.70);
            border-radius: 24px 24px 16px 16px;
            box-shadow: 0 12px 40px rgba(28, 50, 18, 0.32);
            padding: 40px 32px;
            text-align: center;
            color: #1a1c18;
        }
        .logo {
            width: 110px;
            height: 110px;
            border-radius: 50%;
            object-fit: cover;
            border: 3px solid #ffffff;
            box-shadow: 0 8px 24px rgba(28, 50, 18, 0.30);
            margin-bottom: 20px;
        }
        .badge {
            display: inline-block;
            padding: 8px 14px;
            border-radius: 999px;
            background: rgba(201, 232, 184, 0.55);
            color: #1d4a12;
            font-size: 13px;
            font-weight: 700;
            letter-spacing: 0.04em;
            text-transform: uppercase;
            margin-bottom: 16px;
        }
        h1 {
            margin: 0 0 12px;
            font-size: clamp(28px, 5vw, 40px);
            line-height: 1.15;
            color: #1f4f16;
        }
        p {
            margin: 0;
            font-size: 17px;
            line-height: 1.7;
            color: #43483f;
        }
        .footer {
            margin-top: 28px;
            padding-top: 18px;
            border-top: 1px solid rgba(170, 193, 154, 0.55);
            font-size: 14px;
            font-weight: 700;
            color: #3f6832;
            letter-spacing: 0.04em;
        }
    </style>
</head>
<body>
    <main class="card" role="main" aria-labelledby="titre-maintenance">
        <img class="logo" src="/assets/logo.png" alt="Logo AESNA">
        <div class="badge">Maintenance en cours</div>
        <h1 id="titre-maintenance">Site temporairement indisponible</h1>
        <p>Le formulaire d'inscription AESNA est en cours de mise à jour. Merci de revenir un peu plus tard.</p>
        <div class="footer">HO ELA VELOGNO AESNA</div>
    </main>
</body>
</html>`;
}

app.use((req, res, next) => {
    if (!MAINTENANCE_MODE) return next();
    // Laisser passer les ressources nécessaires à la page de maintenance
    if (req.path.startsWith('/assets/')) return next();
    if (req.method === 'GET' || req.method === 'HEAD') {
        return res.status(503).type('html').send(maintenancePage());
    }
    return res.status(503).send(resultPage(false, ["Le site est temporairement indisponible pour maintenance. Veuillez réessayer plus tard."]));
});

const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
        user: process.env.MAIL_USER,
        pass: process.env.MAIL_PASS,
    },
});

const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 4 * 1024 * 1024 },
    fileFilter: (req, file, cb) => {
        const ok = ['.jpg', '.jpeg', '.png', '.pdf'].includes(path.extname(file.originalname).toLowerCase());
        if (!ok) return cb(new Error('Format non autorisé (JPG, PNG, PDF uniquement).'));
        cb(null, true);
    },
});

app.use((req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
});

app.use(express.urlencoded({ extended: true }));

app.use((req, res, next) => {
    res.header('Access-Control-Allow-Origin', '*');
    res.header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.header('Access-Control-Allow-Headers', 'Content-Type');
    if (req.method === 'OPTIONS') return res.sendStatus(204);
    next();
});

app.get('/', (req, res) => {
    res.sendFile(path.join(PUBLIC_DIR, 'index.html'));
});

app.get('/logo.png', (req, res) => {
    res.sendFile(path.join(PUBLIC_DIR, 'assets', 'logo.png'));
});

app.get('/favicon.ico', (req, res) => {
    res.sendFile(path.join(PUBLIC_DIR, 'assets', 'favicon.ico'));
});

app.get('/favicon-32.png', (req, res) => {
    res.sendFile(path.join(PUBLIC_DIR, 'assets', 'favicon-32.png'));
});

app.get('/apple-touch-icon.png', (req, res) => {
    res.sendFile(path.join(PUBLIC_DIR, 'assets', 'apple-touch-icon.png'));
});

app.get('/styles.css', (req, res) => {
    res.sendFile(path.join(PUBLIC_DIR, 'css', 'styles.css'));
});

app.get('/script.js', (req, res) => {
    res.sendFile(path.join(PUBLIC_DIR, 'js', 'script.js'));
});

const ETABLISSEMENTS = {
    1: 'EMIT',
    2: 'ENS',
    3: 'ENI',
    4: 'EGSS-MCI',
    5: 'FDSP',
    7: 'ISTE',
    8: 'ISST',
    9: 'FLSH',
    10: 'Institut Confucius',
    11: 'Faculté des Médecines',
    12: 'Faculté des Sciences',
    13: 'Autre...',
};

const MENTIONS = {
    1: 'Informatique (EMIT)',
    2: 'Informatique (ENI)',
    3: 'Français (ENS)',
    4: 'Management (EMIT)',
    5: 'Information et Communication Multimédia (EMIT)',
    7: 'Mathématique (ENS)',
    8: 'Physique-Chimie (ENS)',
    9: 'Sciences de l\'éducation (ENS)',
    10: 'Sciences Sociales de Développement (EGSS-MCI)',
    11: 'Economie-Gestion (EGSS-MCI)',
    12: 'Marketing-Commerce International (EGSS-MCI)',
    13: 'Médecine Humaine (Faculté des Médecines)',
    14: 'Médecine Technicien de laboratoire (Faculté des Médecines)',
    15: 'Maïeutique (Faculté des Médecines)',
    16: 'Infirmière (Faculté des Médecines)',
    17: 'Physique-Chimie (Faculté des Sciences)',
    18: 'Mathématique et Application (Faculté des Sciences)',
    19: 'Science de la vie (Faculté des Sciences)',
    20: 'Physique et Applications (Faculté des Sciences)',
    21: 'Droit (FDSP)',
    22: 'Sciences Politiques (FDSP)',
    23: 'Sciences Economiques (FDSP)',
    24: 'Histoire et Anthropologie (FLSH)',
    25: 'Géographie et Développement durable (FLSH)',
    26: 'Civilisation et Langue Appliquées (FLSH)',
    27: 'Langue et Monde du Travail (LMT) (FLSH)',
    28: 'Formation générale (Institut Confucius)',
    29: 'Langue et Culture Chinoise (Institut Confucius)',
    30: 'Mandarin (Institut Confucius)',
    31: 'Formation spécialisée Enseignement (Institut Confucius)',
    32: 'Formation générale (Institut Confucius)',
    33: 'Eau (ISST)',
    34: 'Agronomie (ISST)',
    35: 'Technologie (ISTE)',
    36: 'Tourisme (ISTE)',
    37: 'Environnement (ISTE)',
    38: 'Génie Civil (ISTE)',
    39: 'Autre...',
};

function isAutreValue(value) {
    const v = String(value || '').trim().toLowerCase();
    return v === 'autre' || v === 'autre...';
}

function pickManualOrSelect(value) {
    if (Array.isArray(value)) {
        // When "Autre" is selected, both the select value and the manual input share the same name.
        const manual = value.find((v) => v && !isAutreValue(String(v)));
        return String(manual || '').trim();
    }
    return String(value || '').trim();
}

app.post('/submit', upload.single('photo'), async (req, res) => {
    const { nom_prenom, date_lieu_naissance, email, ce1, ce2, cin, adresse, adresse_exacte, tel1, tel2, niveau1, niveau2, promotion, membre_bureau } = req.body;
    const etablissement1 = pickManualOrSelect(req.body.etablissement1);
    const etablissement2 = pickManualOrSelect(req.body.etablissement2);
    const mention1 = pickManualOrSelect(req.body.mention1);
    const mention2 = pickManualOrSelect(req.body.mention2);
    const errors = [];

    if (!nom_prenom) errors.push("Le champ Nom et Prénom est obligatoire.");
    if (!date_lieu_naissance) errors.push("Le champ Date et lieu de naissance est obligatoire.");
    if (estMajeur(date_lieu_naissance) && !cin) errors.push("Le champ N° CIN est obligatoire pour les personnes majeures.");
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.push("L'adresse mail n'est pas valide.");
    if (!adresse) errors.push("Le champ Logement est obligatoire.");
    if (!adresse_exacte) errors.push("Le champ Adresse exacte est obligatoire.");
    if (!tel1 && !tel2) errors.push("Au moins l'un des deux numéros de téléphone est obligatoire.");
    if (!etablissement1 && !etablissement2) errors.push("Au moins l'un des deux établissements est obligatoire.");
    if (!mention1) errors.push("Le champ Mention 1 est obligatoire.");
    if (!['l1', 'l2', 'l3', 'm1', 'm2', 'm2r', 'doctorant'].includes(niveau1)) errors.push("Le champ Niveau 1 est obligatoire.");
    if (!promotion) errors.push("Le champ Promotion est obligatoire.");

    let photo = null;
    if (req.file) {
        photo = {
            buffer: req.file.buffer,
            originalname: req.file.originalname,
            mimetype: req.file.mimetype,
        };
    } else if (req.fileValidationError) {
        errors.push(req.fileValidationError);
    }

    const isPrenovice = (promotion || '').trim().toLowerCase() === 'prenovice';
    if (isPrenovice && !photo && !req.fileValidationError) {
        errors.push("La photo est obligatoire lorsque la promotion est Prenovice.");
    }

    if (errors.length === 0) {
        const niveaux = {
            l1: 'Licence 1', l2: 'Licence 2', l3: 'Licence 3',
            m1: 'Master 1', m2: 'Master 2', m2r: 'Master 2 (Recherche)', doctorant: 'Doctorant',
        };

        const infos = {
            nom_prenom: nom_prenom,
            date_lieu_naissance: date_lieu_naissance,
            email: email,
            ce1: ce1, ce2: ce2, cin: cin || null,
            adresse: adresse, adresse_exacte: adresse_exacte,
            tel1: tel1, tel2: tel2,
            mention: MENTIONS[mention1] || mention1,
            mention2: MENTIONS[mention2] || mention2 || null,
            niveau1: niveaux[niveau1] || niveau1,
            niveau2: niveaux[niveau2] || niveau2 || null,
            promotion: promotion || null,
            etablissement1: ETABLISSEMENTS[etablissement1] || etablissement1 || null,
            etablissement2: ETABLISSEMENTS[etablissement2] || etablissement2 || null,
            membre_bureau: membre_bureau || null,
            photo: photo,
        };

        try {
            await envoyerNotification(infos);
            console.log('E-mail de notification envoyé.');
            return res.send(resultPage(true, []));
        } catch (err) {
            console.error('Échec de l\'envoi de l\'e-mail :', err.message);
            return res.send(resultPage(false, ["L'inscription a bien été reçue mais l'e-mail de notification n'a pas pu être envoyé. Contactez l'administrateur."]));
        }
    }

    res.send(resultPage(false, errors));
});

app.use(express.static(PUBLIC_DIR));

app.use((err, req, res, next) => {
    if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
            return res.status(400).send(resultPage(false, ['Le fichier dépasse la taille maximale de 4 Mo.']));
        }
        return res.status(400).send(resultPage(false, ["Erreur d'upload : " + err.message]));
    }
    if (err) {
        console.error(err);
        return res.status(400).send(resultPage(false, [err.message]));
    }
    next();
});

async function envoyerNotification(infos) {
    const LOGO_URL = 'https://lh3.googleusercontent.com/aida-public/AB6AXuCweRBD9zxU-sH0HyQHIdWJ6-HON5zNJBAT2maJnd_eC8WyZaDTXqMK1erEU43_viYMzJhugNXJVB9uRCSk7uWDQpxUDiDptRUyayQFgV9RWPHoTuOy_deFTidDeuK_EjvG8-AMoAPdASqPCDkovdYFb1uY1PoW82AvqSiwnLsSemgdEN3YI0FozWepvEhzdXkOsv8Tce2LBhB66wgTzx7rz0b5XoDw__RrKoJWIgLsbkn-J6uCNQdCacTtUZ_2XFYNrA';

    const carte = (titre, lignes) => `
        <div style="background:#faf9ff;border:1px solid #e1e8ff;border-radius:12px;margin-bottom:16px;padding:16px 20px;">
            <div style="font-size:12px;font-weight:bold;letter-spacing:1px;text-transform:uppercase;color:#003d9b;margin-bottom:10px;padding-bottom:8px;border-bottom:1px solid #e1e8ff;">${titre}</div>
            ${lignes}
        </div>`;

    const item = (label, valeur) => `
        <div style="display:flex;justify-content:space-between;padding:6px 0;font-size:14px;">
            <span style="color:#434654;">${label}</span>
            <span style="color:#051a3e;font-weight:600;text-align:right;padding-left:12px;">${valeur}</span>
        </div>`;

    const secu = v => escapeHtml(v || '—');
    const attachments = [];

    const html = `<!DOCTYPE html>
<html lang="fr">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"></head>
<body style="margin:0;padding:0;background:#e9edff;font-family:Arial,Helvetica,sans-serif;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#e9edff;padding:24px 12px;">
        <tr>
            <td align="center">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #d8e2ff;box-shadow:0 8px 24px rgba(5,26,62,0.08);">
                    <tr>
                        <td style="background:#003d9b;padding:28px 24px;text-align:center;">
                            <img src="${LOGO_URL}" alt="AESNA" width="90" style="display:block;margin:0 auto 12px;border-radius:12px;">
                            <div style="font-size:20px;font-weight:bold;color:#ffffff;letter-spacing:0.5px;">Nouvelle inscription</div>
                            <div style="font-size:13px;color:#c4d2ff;margin-top:4px;">Association des Étudiants</div>
                        </td>
                    </tr>
                    <tr>
                        <td style="padding:24px;">
                            <p style="font-size:14px;color:#051a3e;margin:0 0 20px;">Bonjour,<br>Une nouvelle inscription a été enregistrée dans le formulaire AESNA&nbsp;:</p>

                            ${carte('Identification',
                                item('Nom et Prénom', secu(infos.nom_prenom)) +
                                item('Date et lieu de naissance', secu(infos.date_lieu_naissance)) +
                                item('Adresse mail', secu(infos.email)) +
                                item('N° CE 1', secu(infos.ce1)) +
                                item('N° CE 2', secu(infos.ce2)) +
                                item('N° CIN', secu(infos.cin)))}

                            ${carte('Coordonnées',
                                item('Logement', secu(infos.adresse)) +
                                item('Adresse exacte', secu(infos.adresse_exacte)) +
                                item('Téléphone 1', secu(infos.tel1)) +
                                item('Téléphone 2', secu(infos.tel2)))}

                            ${carte('Établissement',
                                item('Établissement 1', secu(infos.etablissement1)) +
                                item('Établissement 2', secu(infos.etablissement2)))}

                            ${carte('Académique',
                                item('Mention 1', secu(infos.mention)) +
                                item('Mention 2', secu(infos.mention2)) +
                                item('Niveau 1', secu(infos.niveau1)) +
                                item('Niveau 2', secu(infos.niveau2)) +
                                item('Promotion', secu(infos.promotion)))}

                            ${carte('Association',
                                item('Memebre de bureau', secu(infos.membre_bureau)))}

                            <div style="background:#faf9ff;border:1px solid #e1e8ff;border-radius:12px;padding:16px 20px;">
                                <div style="font-size:12px;font-weight:bold;letter-spacing:1px;text-transform:uppercase;color:#003d9b;margin-bottom:10px;">Photo de profil</div>
                                ${blocPhoto(infos, attachments)}
                            </div>

                            <p style="font-size:12px;color:#737685;text-align:center;margin:20px 0 0;">Inscription reçue le ${new Date().toLocaleString('fr-FR')}</p>
                        </td>
                    </tr>
                    <tr>
                        <td style="background:#e9edff;padding:14px 24px;text-align:center;font-size:12px;color:#434654;">
                            AESNA — Ho ela velogna AESNA
                        </td>
                    </tr>
                </table>
            </td>
        </tr>
    </table>
</body>
</html>`;

    await transporter.sendMail({
        from: process.env.MAIL_FROM,
        to: process.env.MAIL_TO,
        subject: `Nouvelle inscription AESNA — ${infos.nom_prenom || ''}`.trim(),
        text: 'Une nouvelle inscription a été enregistrée. Ouvrez cet e-mail au format HTML pour voir les détails et la photo.',
        html: html,
        attachments: attachments,
    });
}

function blocPhoto(infos, attachments) {
    if (!infos.photo) return '<p style="font-size:14px;color:#737685;margin:0;">Aucune photo fournie.</p>';

    const ext = path.extname(infos.photo.originalname).toLowerCase();
    const nom = path.basename(infos.photo.originalname);

    const pieceJointe = {
        filename: nom,
        content: infos.photo.buffer,
        contentType: infos.photo.mimetype,
        contentDisposition: 'attachment',
    };
    attachments.push(pieceJointe);

    if (['.jpg', '.jpeg', '.png'].includes(ext)) {
        pieceJointe.cid = 'photo@aesna';
        return '<img src="cid:photo@aesna" alt="Photo de profil" width="200" style="display:block;max-width:220px;border-radius:12px;border:1px solid #d8e2ff;margin:0 auto;">'
            + '<p style="font-size:13px;color:#737685;margin:10px 0 0;text-align:center;">La photo est aussi disponible en pièce jointe (téléchargeable).</p>';
    }
    return '<p style="font-size:14px;color:#737685;margin:0;">Photo au format PDF : disponible en pièce jointe ci-dessous (téléchargeable).</p>';
}

function resultPage(success, errors) {
    const alertes = success
        ? `<p class="ok">L'inscription a bien été reçue. Un e-mail de notification a été envoyé.</p>`
        : errors.map(e => `<p class="err">${escapeHtml(e)}</p>`).join('');
    return `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Résultat de la saisie</title>
<style>
    body { font-family: 'Inter', Arial, sans-serif; background: #f1f3ff; display: flex; align-items: center; justify-content: center; min-height: 100vh; margin: 0; padding: 20px; }
    .carte { background: #ffffff; border: 1px solid #c3c6d6; border-radius: 12px; padding: 40px; max-width: 520px; width: 100%; box-shadow: 0 4px 24px rgba(5,26,62,0.08); }
    .titre { color: #003d9b; font-size: 24px; font-weight: 700; margin-top: 0; }
    .ok { color: #1b5e20; background: #e8f5e9; border: 1px solid #a5d6a7; padding: 12px 16px; border-radius: 8px; margin-bottom: 16px; }
    .err { color: #93000a; background: #ffdad6; border: 1px solid #ffb4ab; padding: 12px 16px; border-radius: 8px; margin-bottom: 8px; }
    a { color: #003d9b; font-weight: 600; text-decoration: none; }
    a:hover { text-decoration: underline; }
</style>
</head>
<body>
<div class="carte">
    <h1 class="titre">${success ? 'Enregistrement réussi' : 'Erreur lors de la saisie'}</h1>
    ${alertes}
    <p><a href="/">&larr; Retour au formulaire</a></p>
</div>
</body>
</html>`;
}

function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, c => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    }[c]));
}

module.exports = app;

if (!process.env.VERCEL) {
    app.listen(PORT, () => {
        console.log(`Serveur démarré sur http://localhost:${PORT}`);
    });
}

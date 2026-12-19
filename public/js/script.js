document.addEventListener('DOMContentLoaded', () => {
    const dropzone = document.getElementById('upload-zone');
    const fileInput = document.getElementById('file-input');
    const uploadConfirmation = document.getElementById('upload-confirmation');
    const uploadPreview = document.getElementById('upload-preview');
    let previewUrl = null;
    const form = document.querySelector('form');
    const promotionInput = document.getElementById('promotion');
    const photoRequiredStar = document.getElementById('photo-required-star');
    const photoHint = document.getElementById('photo-hint');
    const dateNaissanceInput = document.getElementById('date_lieu_naissance');
    const cinInput = document.getElementById('cin');
    const cinOptional = document.getElementById('cin-optional');
    const cinRequired = document.getElementById('cin-required');
    const cinHint = document.getElementById('cin-hint');
    const chipRadios = Array.from(document.querySelectorAll('.chip-group__input'));
    const etablissement1 = document.getElementById('etablissement1');
    const etablissement2 = document.getElementById('etablissement2');
    const mentionFields = [
        {
            select: document.getElementById('mention1'),
            selectContainer: document.getElementById('mention1-select-container'),
            manualContainer: document.getElementById('mention1-manual-container'),
            manualInput: document.getElementById('mention1Manual'),
            warning: document.getElementById('mention1-warning'),
            manual: true,
            required: true,
        },
        {
            select: document.getElementById('mention2'),
            selectContainer: document.getElementById('mention2-select-container'),
            manualContainer: document.getElementById('mention2-manual-container'),
            manualInput: document.getElementById('mention2Manual'),
            warning: document.getElementById('mention2-warning'),
            manual: true,
            required: false,
        },
    ];
    mentionFields.forEach((field) => {
        field.originalOptions = field.select
            ? Array.from(field.select.options).map(option => option.cloneNode(true))
            : [];
    });
    const etablissementFields = [
        {
            select: etablissement1,
            manualContainer: document.getElementById('etablissement1-manual-container'),
            manualInput: document.getElementById('etablissement1Manual'),
            required: true,
        },
        {
            select: etablissement2,
            manualContainer: document.getElementById('etablissement2-manual-container'),
            manualInput: document.getElementById('etablissement2Manual'),
            required: false,
        },
    ];
    const API_URL = (location.port === '3000' || location.port === '')
        ? '/submit'
        : 'http://' + location.hostname + ':3000/submit';
    let selectedFiles = [];

    function syncChipAria() {
        chipRadios.forEach((radio) => {
            radio.setAttribute('aria-checked', radio.checked ? 'true' : 'false');
        });
    }

    chipRadios.forEach((radio) => radio.addEventListener('change', syncChipAria));
    syncChipAria();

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

    function isMajeur() {
        const age = ageFromDate(parseDateNaissance(dateNaissanceInput ? dateNaissanceInput.value : ''));
        return age !== null && age >= 18;
    }

    function updateCinRequirement() {
        const required = isMajeur();
        if (cinInput) cinInput.required = required;
        if (cinOptional) cinOptional.classList.toggle('hidden', required);
        if (cinRequired) cinRequired.classList.toggle('hidden', !required);
        if (cinHint) {
            cinHint.textContent = required ? 'Obligatoire (personne majeure).' : 'Facultatif pour les mineurs.';
            cinHint.classList.toggle('text-error', required);
            cinHint.classList.toggle('text-outline', !required);
        }
    }

    if (dateNaissanceInput) {
        dateNaissanceInput.addEventListener('input', updateCinRequirement);
        dateNaissanceInput.addEventListener('change', updateCinRequirement);
        updateCinRequirement();
    }

    function normalizeText(value) {
        return (value || '')
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .toLowerCase()
            .replace(/[^a-z0-9]/g, '');
    }

    function isPrenovicePromotion() {
        return normalizeText(promotionInput ? promotionInput.value : '') === 'prenovice';
    }

    function updatePhotoRequirement() {
        const required = isPrenovicePromotion();
        if (photoRequiredStar) photoRequiredStar.classList.toggle('hidden', !required);
        if (photoHint) {
            photoHint.textContent = required
                ? 'La photo est obligatoire pour la promotion Prenovice.'
                : 'Obligatoire si la promotion est Prenovice.';
            photoHint.classList.toggle('text-error', required);
            photoHint.classList.toggle('text-outline', !required);
        }
    }

    if (promotionInput) {
        promotionInput.addEventListener('input', updatePhotoRequirement);
        promotionInput.addEventListener('change', updatePhotoRequirement);
        updatePhotoRequirement();
    }

    function getSelectedEtablissements() {
        const etablissements = [];
        [etablissement1, etablissement2].forEach((select) => {
            if (!select) return;
            const selected = select.options[select.selectedIndex];
            if (selected && selected.value) {
                etablissements.push(selected.textContent.trim());
            }
        });
        return [...new Set(etablissements)];
    }

    function getMentionEtablissement(optionText) {
        const matches = Array.from(optionText.matchAll(/\(([^)]+)\)/g));
        if (matches.length === 0) return '';
        return matches[matches.length - 1][1].trim();
    }

    function updateMentionOptions() {
        mentionFields.forEach(updateMentionField);
    }

    function updateMentionField(field) {
        if (!field.select) return;

        const selectedEtablissements = getSelectedEtablissements();
        const selectedMentionValue = field.select.value;
        const allOptions = field.originalOptions.slice();
        const placeholder = allOptions.find(option => option.value === '') || new Option('Sélectionner...', '');
        const mentionOptions = allOptions.filter(option => option.value !== '');
        const isDisabled = selectedEtablissements.length === 0;

        field.select.innerHTML = '';
        const placeholderClone = placeholder.cloneNode(true);
        placeholderClone.textContent = isDisabled ? 'Veuillez sélectionner d’abord un établissement' : placeholderClone.textContent;
        field.select.appendChild(placeholderClone);

        const filteredOptions = isDisabled
            ? []
            : mentionOptions.filter((option) => {
                const mentionEtablissement = getMentionEtablissement(option.textContent);
                return selectedEtablissements.some((etablissement) =>
                    normalizeText(mentionEtablissement) === normalizeText(etablissement)
                );
            });

        filteredOptions.forEach((option) => {
            const clonedOption = option.cloneNode(true);
            clonedOption.selected = option.value !== '' && option.value === selectedMentionValue;
            field.select.appendChild(clonedOption);
        });

        field.select.disabled = isDisabled;
        if (field.warning && !isDisabled) {
            field.warning.classList.add('hidden');
        }
        if (isDisabled) {
            field.select.selectedIndex = 0;
        } else if (selectedMentionValue && filteredOptions.some(option => option.value === selectedMentionValue)) {
            field.select.value = selectedMentionValue;
        } else {
            field.select.selectedIndex = 0;
        }
    }

    function isAutreValue(value) {
        const v = normalizeText(value);
        return v === 'autre' || v === 'autre...';
    }

    function toggleEtablissementField(field) {
        if (!field.select || !field.manualInput || !field.manualContainer) return;

        const isOther = isAutreValue(field.select.value);
        if (isOther) {
            field.manualContainer.classList.remove('hidden');
            field.manualInput.disabled = false;
            field.manualInput.required = field.required;
        } else {
            field.manualContainer.classList.add('hidden');
            field.manualInput.disabled = true;
            field.manualInput.required = false;
            field.manualInput.value = '';
        }
    }

    function toggleMentionField(field) {
        if (!field.manual) return;
        if (!field.select || !field.manualInput || !field.selectContainer || !field.manualContainer || !etablissement2) return;

        const etablissementIsOther = [etablissement1, etablissement2].some((select) => select && isAutreValue(select.value));
        const mentionIsOther = isAutreValue(field.select.value);

        if (etablissementIsOther) {
            // Établissement "Autre" => mention saisie manuellement (obligatoire pour mention 1)
            field.selectContainer.classList.add('hidden');
            field.manualContainer.classList.remove('hidden');
            field.select.disabled = true;
            field.select.required = false;
            field.select.selectedIndex = 0;
            field.manualInput.disabled = false;
            field.manualInput.required = field.required;
        } else if (mentionIsOther) {
            // Mention "Autre..." choisie dans la liste => saisie manuelle
            field.selectContainer.classList.remove('hidden');
            field.manualContainer.classList.remove('hidden');
            field.select.disabled = false;
            field.select.required = field.required;
            field.manualInput.disabled = false;
            field.manualInput.required = field.required;
        } else {
            field.selectContainer.classList.remove('hidden');
            field.manualContainer.classList.add('hidden');
            field.select.required = field.required;
            field.manualInput.disabled = true;
            field.manualInput.required = false;
            field.manualInput.value = '';
        }
    }

    [etablissement1, etablissement2].forEach((select) => {
        if (!select) return;
        select.addEventListener('change', () => {
            etablissementFields.forEach(toggleEtablissementField);
            updateMentionOptions();
            mentionFields.forEach(toggleMentionField);
        });
    });

    etablissementFields.forEach(toggleEtablissementField);
    updateMentionOptions();
    mentionFields.forEach(toggleMentionField);

    mentionFields.forEach((field) => {
        if (!field.selectContainer || !field.select) return;
        field.selectContainer.addEventListener('click', () => {
            if (field.select.disabled && field.warning) {
                field.warning.classList.remove('hidden');
                clearTimeout(field._warningTimer);
                field._warningTimer = setTimeout(() => field.warning.classList.add('hidden'), 4000);
            }
        });
        field.select.addEventListener('change', () => toggleMentionField(field));
    });

    function preventDefaults(e) {
        e.preventDefault();
        e.stopPropagation();
    }

    function highlight() {
        if (dropzone) dropzone.classList.add('dragover');
    }

    function unhighlight() {
        if (dropzone) dropzone.classList.remove('dragover');
    }

    function compressImage(file) {
        return new Promise((resolve) => {
            const img = new Image();
            const url = URL.createObjectURL(file);
            img.onload = function () {
                const MAX_DIM = 1600;
                let width = img.width;
                let height = img.height;
                const ratio = Math.min(MAX_DIM / width, MAX_DIM / height, 1);
                width = Math.round(width * ratio);
                height = Math.round(height * ratio);
                const canvas = document.createElement('canvas');
                canvas.width = width;
                canvas.height = height;
                const ctx = canvas.getContext('2d');
                ctx.fillStyle = '#ffffff';
                ctx.fillRect(0, 0, width, height);
                ctx.drawImage(img, 0, 0, width, height);
                URL.revokeObjectURL(url);
                canvas.toBlob((blob) => {
                    const name = file.name.replace(/\.[^.]+$/, '') + '.jpg';
                    resolve(new File([blob], name, { type: 'image/jpeg' }));
                }, 'image/jpeg', 0.8);
            };
            img.onerror = function () {
                URL.revokeObjectURL(url);
                resolve(file);
            };
            img.src = url;
        });
    }

    function clearPreview() {
        if (previewUrl) {
            URL.revokeObjectURL(previewUrl);
            previewUrl = null;
        }
        if (uploadPreview) {
            uploadPreview.classList.add('hidden');
            uploadPreview.removeAttribute('src');
        }
        if (dropzone) dropzone.classList.remove('has-preview');
    }

    function handleFiles(files) {
        clearPreview();
        if (uploadConfirmation) uploadConfirmation.classList.add('hidden');
        const MAX = 8 * 1024 * 1024;
        const MAX_PDF = 4 * 1024 * 1024;
        const tooLarge = [];
        const tasks = [];
        Array.from(files).forEach((file) => {
            if (file.size > MAX) {
                tooLarge.push(`${file.name} : image trop volumineuse (max 8 Mo)`);
                return;
            }
            const type = (file.type || '').toLowerCase();
            if (type.startsWith('image/') || /\.(jpe?g|png)$/i.test(file.name)) {
                tasks.push(compressImage(file));
            } else if (file.size > MAX_PDF) {
                tooLarge.push(`${file.name} : PDF trop volumineux (max 4 Mo)`);
            } else {
                tasks.push(Promise.resolve(file));
            }
        });
        if (tooLarge.length > 0) {
            if (uploadConfirmation) {
                uploadConfirmation.textContent = `Erreur d'enregistrement : ${tooLarge.join(', ')}`;
                uploadConfirmation.classList.add('is-error');
                uploadConfirmation.classList.remove('hidden');
            }
            return;
        }
        if (tasks.length === 0) return;
        Promise.all(tasks).then((results) => {
            selectedFiles = results;
            const first = results[0];
            if (uploadPreview && first && first.type.startsWith('image/')) {
                previewUrl = URL.createObjectURL(first);
                uploadPreview.src = previewUrl;
                uploadPreview.classList.remove('hidden');
                if (dropzone) dropzone.classList.add('has-preview');
            }
            if (uploadConfirmation) {
                uploadConfirmation.textContent = 'Votre image est enregistrée';
                uploadConfirmation.classList.remove('is-error', 'hidden');
            }
        });
    }

    if (dropzone && fileInput) {
        dropzone.addEventListener('click', () => fileInput.click());
        ['dragenter', 'dragover', 'dragleave', 'drop'].forEach((name) => {
            dropzone.addEventListener(name, preventDefaults, false);
        });
        ['dragenter', 'dragover'].forEach((name) => {
            dropzone.addEventListener(name, highlight, false);
        });
        ['dragleave', 'drop'].forEach((name) => {
            dropzone.addEventListener(name, unhighlight, false);
        });
        dropzone.addEventListener('drop', (e) => handleFiles(e.dataTransfer.files), false);
        fileInput.addEventListener('change', function () {
            handleFiles(this.files);
        });
    }

    if (form) {
        form.addEventListener('submit', function (e) {
            e.preventDefault();

            if (isPrenovicePromotion() && selectedFiles.length === 0) {
                const errorList = document.getElementById('liste-erreurs');
                if (errorList) {
                    errorList.innerHTML = '';
                    const p = document.createElement('p');
                    p.className = 'mb-2';
                    p.textContent = '• La photo est obligatoire lorsque la promotion est Prenovice.';
                    errorList.appendChild(p);
                }
                const modalError = document.getElementById('modal-erreur');
                if (modalError) modalError.classList.remove('hidden');
                return;
            }

            const submitButton = form.querySelector('button[type="submit"]');
            if (submitButton) {
                submitButton.disabled = true;
                submitButton.textContent = 'Envoi en cours…';
            }
            const formData = new FormData(form);
            const toLabel = (fieldId) => {
                const select = document.getElementById(fieldId);
                if (!select || select.disabled) return;
                const selected = select.options[select.selectedIndex];
                if (selected && selected.value) {
                    formData.set(fieldId, selected.textContent.trim());
                }
            };
            toLabel('etablissement1');
            toLabel('etablissement2');
            toLabel('mention1');
            toLabel('mention2');
            etablissementFields.forEach((field) => {
                if (field.select && field.manualInput && isAutreValue(field.select.value)) {
                    formData.set(field.select.name, field.manualInput.value.trim());
                }
            });
            if (selectedFiles.length > 0) {
                formData.delete('photo');
                formData.append('photo', selectedFiles[0]);
            }
            const xhr = new XMLHttpRequest();
            xhr.open('POST', API_URL);
            xhr.onload = function () {
                const temp = document.createElement('div');
                temp.innerHTML = xhr.responseText;
                const errors = Array.from(temp.querySelectorAll('.err')).map((el) => el.textContent);
                if (xhr.status === 200 && errors.length === 0) {
                    const formWrapper = form.closest('.w-full.max-w-form-max-width');
                    if (formWrapper) formWrapper.classList.add('hidden');
                    const modalSuccess = document.getElementById('modal-succes');
                    if (modalSuccess) modalSuccess.classList.remove('hidden');
                } else {
                    const errorList = document.getElementById('liste-erreurs');
                    if (errorList) {
                        errorList.innerHTML = '';
                        const messages = errors.length > 0 ? errors : ['Erreur serveur (' + xhr.status + '). Réessayez.'];
                        messages.forEach((message) => {
                            const paragraph = document.createElement('p');
                            paragraph.className = 'mb-2';
                            paragraph.textContent = '• ' + message;
                            errorList.appendChild(paragraph);
                        });
                    }
                    const modalError = document.getElementById('modal-erreur');
                    if (modalError) modalError.classList.remove('hidden');
                    if (submitButton) {
                        submitButton.disabled = false;
                        submitButton.textContent = 'Soumettre le formulaire';
                    }
                }
            };
            xhr.onerror = function () {
                alert('Erreur réseau. Vérifiez votre connexion puis réessayez.');
                if (submitButton) {
                    submitButton.disabled = false;
                    submitButton.textContent = 'Soumettre le formulaire';
                }
            };
            xhr.send(formData);
        });

        const btnCloseSuccess = document.getElementById('btn-fermer-succes');
        if (btnCloseSuccess) {
            btnCloseSuccess.addEventListener('click', () => window.location.reload());
        }

        const btnCloseError = document.getElementById('btn-fermer-erreur');
        if (btnCloseError) {
            btnCloseError.addEventListener('click', () => {
                const modalError = document.getElementById('modal-erreur');
                if (modalError) modalError.classList.add('hidden');
            });
        }
    }
});

/* ===================== PWA : enregistrement du service worker ===================== */
if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('/sw.js').catch(() => {});
    });
}

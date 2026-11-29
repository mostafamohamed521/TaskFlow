/*
 * Minimal toast helper. Replace with Mostafa's shared toast component
 * once it exists in the shared foundation.
 */

const TOAST_DURATION_MS = 4500;


function getToastRegion() {
    let region = document.getElementById('tf-toast-region');

    if (!region) {
        region = document.createElement('div');
        region.id = 'tf-toast-region';
        region.className = 'tf-toast-region';
        region.setAttribute('role', 'status');
        region.setAttribute('aria-live', 'polite');
        document.body.append(region);
    }

    return region;
}


export function showToast(message) {
    const toast = document.createElement('p');

    toast.className = 'tf-toast';
    toast.textContent = message;
    getToastRegion().append(toast);

    window.setTimeout(() => toast.remove(), TOAST_DURATION_MS);
}

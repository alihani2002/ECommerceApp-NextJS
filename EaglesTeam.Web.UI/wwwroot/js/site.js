// Theme Management
const updateThemeIcon = (theme) => {
    const icons = document.querySelectorAll('.bi-moon-stars, .bi-sun');
    icons.forEach(icon => {
        if (theme === 'dark') {
            icon.classList.remove('bi-moon-stars');
            icon.classList.add('bi-sun');
        } else {
            icon.classList.remove('bi-sun');
            icon.classList.add('bi-moon-stars');
        }
    });
};

const toggleTheme = () => {
    const currentTheme = document.documentElement.getAttribute('data-theme');
    const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', newTheme);
    localStorage.setItem('theme', newTheme);
    updateThemeIcon(newTheme);
    window.dispatchEvent(new CustomEvent('themechange', { detail: { theme: newTheme } }));
};

// Language Management (RTL/LTR)
const toggleLanguage = () => {
    const currentLang = document.documentElement.getAttribute('lang') || 'en';
    const newLang = currentLang === 'en' ? 'ar' : 'en';
    const newDir = newLang === 'ar' ? 'rtl' : 'ltr';

    document.documentElement.setAttribute('lang', newLang);
    document.documentElement.setAttribute('dir', newDir);
    localStorage.setItem('lang', newLang);

    updateBootstrap(newDir);
};

const updateBootstrap = (dir) => {
    const themeLink = document.getElementById('bootstrap-theme');
    if (themeLink) {
        if (dir === 'rtl') {
            themeLink.href = '/lib/bootstrap/dist/css/bootstrap.rtl.min.css';
        } else {
            themeLink.href = '/lib/bootstrap/dist/css/bootstrap.min.css';
        }
    }
}

// Initialize Settings
document.addEventListener('DOMContentLoaded', () => {
    const savedTheme = localStorage.getItem('theme') || 'light';
    document.documentElement.setAttribute('data-theme', savedTheme);
    updateThemeIcon(savedTheme);

    const savedLang = localStorage.getItem('lang') || 'en';
    const savedDir = savedLang === 'ar' ? 'rtl' : 'ltr';
    document.documentElement.setAttribute('lang', savedLang);
    document.documentElement.setAttribute('dir', savedDir);

    updateBootstrap(savedDir);
});

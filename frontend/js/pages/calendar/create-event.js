const calendarFrame = document.getElementById('calendar-frame');

calendarFrame.addEventListener('load', () => {
    const createButton = calendarFrame.contentDocument.getElementById('calendar-create');

    if (!createButton) {
        console.error('Calendar create-event dialog trigger was not found.');
        return;
    }

    createButton.click();
});

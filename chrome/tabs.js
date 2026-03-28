/**
 * Tab UI: show one panel and mark the active tab button.
 * @param {Event} evt
 * @param {string} tabName - DOM id of the tab content panel (e.g. listingsTab)
 */
export function changeTab(evt, tabName) {
  const tabcontent = document.querySelectorAll('.tabcontent');
  const tablinks = document.querySelectorAll('.tablinks');

  tabcontent.forEach((content) => {
    content.style.display = 'none';
  });

  tablinks.forEach((link) => {
    link.classList.remove('active');
  });

  document.getElementById(tabName).style.display = 'block';
  evt.currentTarget.classList.add('active');
}

/** Wire .tablinks buttons to changeTab using id pattern: fooBtn -> fooTab */
export function setupTabNavigation() {
  const tabs = document.querySelectorAll('.tablinks');
  tabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      changeTab({ currentTarget: tab }, tab.id.replace('Btn', 'Tab'));
    });
  });
}

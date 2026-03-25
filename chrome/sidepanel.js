// Handler: Receive message (listings data) run update panel with payload
chrome.runtime.onMessage.addListener((msg) => {
  console.log({"msg.payload": msg.payload})
  if (msg.type === "UPDATE_PANEL") updateTable(msg.payload);
});

// Handler: Update table on page. 

//  clear the table with empty data
//  add new data iteratively
//  add the new table data and add to dom

const updateTable = (listings) => {
  const tbody = document.getElementById("tableBody");
  let html = "";

  tbody.innerHTML = "";

  listings.forEach(l => {
    html += `<tr>`
    html += `<td><a href="${l.url}" target="_blank">${l.title}</a></td>`
    html += `<td>${l.subtitle}</td>`
    html += `<td>${l.price}</td>`
    html += `<td>${l.rating_score}</td>`
    html += `<td>${l.rating_number}</td>`
    html += `</tr>`
  });

  tbody.innerHTML = html;
}

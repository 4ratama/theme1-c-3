const nameLabel = document.createElement("label");
nameLabel.htmlFor = "name-input";
nameLabel.textContent = "名前";

const nameInput = document.createElement("input");
nameInput.type = "text";
nameInput.id = "name-input";
nameInput.name = "name";

document.body.append(nameLabel, nameInput);

const eatButton = document.getElementById("btn-eat");
const eatCount = document.getElementById("eat-count");
let count = Number(eatCount.textContent);

eatButton.addEventListener("click", () => {
	count += 1;
	eatCount.textContent = String(count);
});


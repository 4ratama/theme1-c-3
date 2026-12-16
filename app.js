const eatButton = document.getElementById("btn-eat");
const eatCount = document.getElementById("eat-count");
const eatNum = document.getElementById("eat-num");
let count = Number(eatCount.textContent);
let eatNumCount = Number(eatNum.textContent);

eatButton.addEventListener("click", () => {
	count += 1;
	eatNumCount += 1;
	eatCount.textContent = String(count);
	eatNum.textContent = String(eatNumCount);
});


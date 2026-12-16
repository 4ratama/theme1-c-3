const eatButton = document.getElementById("btn-eat");
const skipButton = document.getElementById("btn-skip");
const undecidedButton = document.getElementById("btn-undecided");

const eatCount = document.getElementById("eat-count");
const eatNum = document.getElementById("eat-num");
const skipNum = document.getElementById("skip-num");
const undecidedNum = document.getElementById("undecided-num");

let count = Number(eatCount.textContent);
let eatNumCount = Number(eatNum.textContent);
let skipNumCount = Number(skipNum.textContent);
let undecidedNumCount = Number(undecidedNum.textContent);

// 食べるボタン
eatButton.addEventListener("click", () => {
	count += 1;
	eatNumCount += 1;
	eatCount.textContent = String(count);
	eatNum.textContent = String(eatNumCount);
});

// 食べないボタン
skipButton.addEventListener("click", () => {
	skipNumCount += 1;
	skipNum.textContent = String(skipNumCount);
});

// 未定ボタン
undecidedButton.addEventListener("click", () => {
	undecidedNumCount += 1;
	undecidedNum.textContent = String(undecidedNumCount);
});


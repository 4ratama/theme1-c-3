const resetButton = document.getElementById("reset-btn");

resetButton.addEventListener("click", () => {
	count = 0;
	eatNumCount = 0;
	skipNumCount = 0;
	undecidedNumCount = 0;

	eatCount.textContent = "0";
	eatNum.textContent = "0";
	skipNum.textContent = "0";
	undecidedNum.textContent = "0";
});
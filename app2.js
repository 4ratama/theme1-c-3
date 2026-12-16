const resetButton = document.getElementById("reset-btn");

resetButton.addEventListener("click", () => {
	document.getElementById("eat-count").textContent = "0";
	document.getElementById("eat-num").textContent = "0";
	document.getElementById("skip-num").textContent = "0";
	document.getElementById("undecided-num").textContent = "0";
});
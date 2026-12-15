// 汎用エラー
(function () {
  var btn = document.getElementById('dialog-btn-10');
  var dialog = document.getElementById('dialog-10');
  var closeBtns = dialog ? dialog.querySelectorAll('button') : [];

  if (!btn || !dialog) return;

  function openDialog() {
    dialog.style.display = 'block';
    document.body.style.overflow = 'hidden';
  }

  function closeDialog() {
    dialog.style.display = 'none';
    document.body.style.overflow = 'auto';
  }

  btn.addEventListener('click', openDialog);
  closeBtns.forEach(function (button) {
    button.addEventListener('click', closeDialog);
  });

  dialog.addEventListener('click', function (event) {
    if (event.target === dialog) {
      closeDialog();
    }
  });

  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape' && dialog.style.display === 'block') {
      closeDialog();
    }
  });
})();



// post,edit共通

document.addEventListener("DOMContentLoaded", function () {
  /* タグ選択 */
  var accordionBtn = document.querySelector(".accordionBtn");
  var accordionPanel = document.getElementById("tagAccordionPanel");
  var selectedTags = document.querySelector(".selectedTags");
  var tagButtons = document.querySelectorAll(".accordionPanel .tag");

  if (accordionBtn && accordionPanel) {
    accordionBtn.addEventListener("click", function () {
      var isOpen = accordionBtn.getAttribute("aria-expanded") === "true";
      accordionBtn.setAttribute("aria-expanded", String(!isOpen));
      accordionPanel.hidden = isOpen;
      accordionBtn.textContent = isOpen ? "＋ タグ追加" : "－ タグ追加";
    });
  }

  function removeTag(tagButton, tagIndex) {
    if (!selectedTags) return;

    tagButton.setAttribute("aria-pressed", "false");
    var selectedTag = Array.from(selectedTags.children).find(function (item) {
      return item.dataset.tagIndex === String(tagIndex);
    });
    if (selectedTag) selectedTag.remove();
  }

  tagButtons.forEach(function (tagButton, tagIndex) {
    tagButton.addEventListener("click", function () {
      if (!selectedTags) return;

      var isSelected = tagButton.getAttribute("aria-pressed") === "true";
      if (isSelected) {
        removeTag(tagButton, tagIndex);
        return;
      }

      var tagName = tagButton.textContent.trim();
      tagButton.setAttribute("aria-pressed", "true");

      var selectedTag = document.createElement("span");
      selectedTag.className = "selectedTag";
      selectedTag.dataset.tagIndex = String(tagIndex);

      var label = document.createElement("span");
      label.textContent = tagName;

      var removeButton = document.createElement("button");
      removeButton.type = "button";
      removeButton.className = "selectedTagRemove";
      removeButton.setAttribute("aria-label", tagName + "の選択を解除");
      removeButton.textContent = "×";
      removeButton.addEventListener("click", function () {
        removeTag(tagButton, tagIndex);
      });

      selectedTag.append(label, removeButton);
      selectedTags.appendChild(selectedTag);
    });
  });

  /* 画像選択とプレビュー */
  var imageInput = document.getElementById("imgInput");
  var imagePreview = document.querySelector(".selectedImgs");
  var maxImages = 3;
  var selectedFiles = [];

  if (imageInput && imagePreview) {
    imageInput.multiple = true;

    function updateImagePreview() {
      imagePreview.replaceChildren();

      selectedFiles.forEach(function (file, index) {
        var imageBox = document.createElement("div");
        imageBox.className = "selectedImageItem";

        var image = document.createElement("img");
        var imageUrl = URL.createObjectURL(file);
        image.src = imageUrl;
        image.alt = "選択した画像" + (index + 1);
        image.addEventListener("load", function () {
          URL.revokeObjectURL(imageUrl);
        }, { once: true });

        var removeButton = document.createElement("button");
        removeButton.type = "button";
        removeButton.className = "removeImageBtn";
        removeButton.textContent = "×";
        removeButton.setAttribute("aria-label", "画像" + (index + 1) + "を削除");
        removeButton.addEventListener("click", function () {
          selectedFiles.splice(index, 1);
          updateImagePreview();
        });

        imageBox.appendChild(image);
        imageBox.appendChild(removeButton);
        imagePreview.appendChild(imageBox);
      });

      imagePreview.hidden = selectedFiles.length === 0;

      var dataTransfer = new DataTransfer();
      selectedFiles.forEach(function (file) {
        dataTransfer.items.add(file);
      });
      imageInput.files = dataTransfer.files;
    }

    imageInput.addEventListener("change", function (event) {
      var newFiles = Array.from(event.target.files);
      var invalidFile = newFiles.some(function (file) {
        return !file.type.startsWith("image/");
      });

      if (invalidFile) {
        alert("画像ファイルを選択してください。");
        updateImagePreview();
        return;
      }

      if (selectedFiles.length + newFiles.length > maxImages) {
        alert("画像は3枚まで選択できます。");
        updateImagePreview();
        return;
      }

      selectedFiles.push(...newFiles);
      updateImagePreview();
    });

    imagePreview.hidden = true;
  }

  /* 投稿・編集フォームの共通入力チェック */
  var postForm = document.querySelector(".postForm") || document.getElementById("postForm");
  if (!postForm) return;

  var postTitle = document.getElementById("postTitle");
  var postText = document.getElementById("postText");
  var payment = document.getElementById("payment");
  var day = document.getElementById("day");
  var tagGroup = document.querySelector(".tagGroup");

  function showPostError(element, message) {
    if (!element) return;

    var group = element.closest(".postFormGroup") || element;
    var oldError = group.querySelector(".postError");
    if (oldError) oldError.remove();

    var errorMessage = document.createElement("p");
    errorMessage.className = "postError";
    errorMessage.textContent = message;

    if (element.classList.contains("tagGroup")) {
      element.prepend(errorMessage);
    } else {
      element.before(errorMessage);
    }

    element.classList.add("postInputError");
    element.setAttribute("aria-invalid", "true");
  }

  function clearPostError(element) {
    if (!element) return;

    var group = element.closest(".postFormGroup") || element;
    var errorMessage = group.querySelector(".postError");
    if (errorMessage) errorMessage.remove();

    element.classList.remove("postInputError");
    element.removeAttribute("aria-invalid");
  }

  function clearAllPostErrors() {
    [postTitle, postText, payment, day, tagGroup].forEach(clearPostError);
  }

  postForm.addEventListener("submit", function (event) {
    clearAllPostErrors();

    var hasError = false;
    var firstError = null;

    if (postTitle && postTitle.value.trim() === "") {
      showPostError(postTitle, "タイトルを入力してください。");
      hasError = true;
      firstError = firstError || postTitle;
    }

    if (postText && postText.value.trim() === "") {
      showPostError(postText, "本文を入力してください。");
      hasError = true;
      firstError = firstError || postText;
    }

    if (tagGroup && document.querySelectorAll(".selectedTag").length === 0) {
      showPostError(tagGroup, "タグを1つ以上選択してください。");
      hasError = true;
      firstError = firstError || tagGroup;
    }

    if (payment) {
      var paymentValue = payment.value.trim();
      var paymentError = "";

      if (paymentValue === "") {
        paymentError = "入札上限を入力してください。";
      } else if (!/^[0-9]+$/.test(paymentValue)) {
        paymentError = "入札上限は半角数字で入力してください。";
      } else {
        var price = Number(paymentValue);
        if (price < 500) {
          paymentError = "入札上限は500円以上で入力してください。";
        } else if (price % 50 !== 0) {
          paymentError = "入札上限は50円刻みで入力してください。";
        }
      }

      if (paymentError !== "") {
        showPostError(payment, paymentError);
        hasError = true;
        firstError = firstError || payment;
      }
    }

    if (day && day.value === "") {
      showPostError(day, "納期を選択してください。");
      hasError = true;
      firstError = firstError || day;
    }

    if (hasError) {
      event.preventDefault();
      if (firstError) {
        firstError.scrollIntoView({ behavior: "smooth", block: "center" });
        if (firstError !== tagGroup) {
          firstError.focus({ preventScroll: true });
        }
      }
    }
  });

  [postTitle, postText, payment, day].forEach(function (element) {
    if (!element) return;
    element.addEventListener("input", function () {
      clearPostError(element);
    });
    element.addEventListener("change", function () {
      clearPostError(element);
    });
  });

  if (tagGroup) {
    tagButtons.forEach(function (button) {
      button.addEventListener("click", function () {
        if (document.querySelectorAll(".selectedTag").length > 0) {
          clearPostError(tagGroup);
        }
      });
    });
  }
});

// post,edit共通

document.addEventListener("DOMContentLoaded", function () {

  /* タグ選択に必要な要素を取得 */
  var accordionBtn = document.querySelector(".accordionBtn");
  var accordionPanel = document.getElementById("tagAccordionPanel");
  var selectedTags = document.querySelector(".selectedTags");
  var tagButtons = document.querySelectorAll(".accordionPanel .tag");

  /* アコーディオンメニューの開閉 */
  if (accordionBtn && accordionPanel) {
    accordionBtn.addEventListener("click", function () {
      var isOpen = accordionBtn.getAttribute("aria-expanded") === "true";

      accordionBtn.setAttribute("aria-expanded", String(!isOpen));
      accordionPanel.hidden = isOpen;
      accordionBtn.textContent = isOpen ? "＋ タグ追加" : "－ タグ追加";
    });
  }

  /* 選択したタグを解除 */
  function removeTag(tagName) {
    var tagButton = Array.from(tagButtons).find(function (button) {
      return button.textContent.trim() === tagName;
    });

    if (!tagButton || !selectedTags) return;

    tagButton.setAttribute("aria-pressed", "false");

    var selectedTag = Array.from(selectedTags.children).find(function (item) {
      return item.dataset.tag === tagName;
    });

    if (selectedTag) {
      selectedTag.remove();
    }
  }

  /* タグをクリックしたときの処理 */
  tagButtons.forEach(function (tagButton) {
    tagButton.addEventListener("click", function () {
      if (!selectedTags) return;

      var tagName = tagButton.textContent.trim();
      var isSelected = tagButton.getAttribute("aria-pressed") === "true";

      /* 選択済みなら解除 */
      if (isSelected) {
        removeTag(tagName);
        return;
      }

      /* タグを選択状態にする */
      tagButton.setAttribute("aria-pressed", "true");

      /* 選択済みタグの表示要素を作成 */
      var selectedTag = document.createElement("span");
      selectedTag.className = "selectedTag";
      selectedTag.dataset.tag = tagName;

      /* タグ名を表示 */
      var label = document.createElement("span");
      label.textContent = tagName;

      /* タグ削除ボタンを作成 */
      var removeButton = document.createElement("button");
      removeButton.type = "button";
      removeButton.className = "selectedTagRemove";
      removeButton.setAttribute("aria-label", tagName + "の選択を解除");
      removeButton.textContent = "×";

      /* 削除ボタンを押したとき */
      removeButton.addEventListener("click", function () {
        removeTag(tagName);
      });

      /* 選択済みタグを画面に追加 */
      selectedTag.append(label, removeButton);
      selectedTags.appendChild(selectedTag);
    });
  });


  /* 画像選択に必要な要素を取得 */
  var imageInput = document.getElementById("imgInput");
  var imagePreview = document.querySelector(".selectedImgs");

  /* 選択できる画像の最大枚数 */
  var maxImages = 3;

  /* 選択した画像を保存する配列 */
  var selectedFiles = [];

  /* 画像選択欄が存在する場合 */
  if (imageInput && imagePreview) {

    /* 複数画像を選択できるようにする */
    imageInput.multiple = true;

    /* 選択画像のプレビューを更新 */
    function updateImagePreview() {

      /* 以前のプレビューを削除 */
      imagePreview.replaceChildren();

      /* 選択画像を1枚ずつ表示 */
      selectedFiles.forEach(function (file, index) {

        /* 画像を囲む要素を作成 */
        var imageBox = document.createElement("div");
        imageBox.className = "selectedImageItem";

        /* 画像要素を作成 */
        var image = document.createElement("img");
        var imageUrl = URL.createObjectURL(file);

        image.src = imageUrl;
        image.alt = "選択した画像" + (index + 1);

        /* 画像読み込み後に一時URLを解放 */
        image.addEventListener("load", function () {
          URL.revokeObjectURL(imageUrl);
        }, { once: true });

        /* 画像削除ボタンを作成 */
        var removeButton = document.createElement("button");
        removeButton.type = "button";
        removeButton.className = "removeImageBtn";
        removeButton.textContent = "×";
        removeButton.setAttribute("aria-label", "画像" + (index + 1) + "を削除");

        /* 削除ボタンを押したとき */
        removeButton.addEventListener("click", function () {
          selectedFiles.splice(index, 1);
          updateImagePreview();
        });

        /* プレビューを画面に追加 */
        imageBox.appendChild(image);
        imageBox.appendChild(removeButton);
        imagePreview.appendChild(imageBox);
      });

      /* 画像がない場合はプレビューを非表示 */
      imagePreview.hidden = selectedFiles.length === 0;

      /* フォーム送信用のファイル一覧を更新 */
      var dataTransfer = new DataTransfer();

      selectedFiles.forEach(function (file) {
        dataTransfer.items.add(file);
      });

      imageInput.files = dataTransfer.files;
    }

    /* 画像を選択したとき */
    imageInput.addEventListener("change", function (event) {

      /* 新しく選択した画像を取得 */
      var newFiles = Array.from(event.target.files);

      /* 画像以外のファイルを確認 */
      var invalidFile = newFiles.some(function (file) {
        return !file.type.startsWith("image/");
      });

      /* 画像以外が選択された場合 */
      if (invalidFile) {
        alert("画像ファイルを選択してください。");
        updateImagePreview();
        return;
      }

      /* 3枚を超えた場合 */
      if (selectedFiles.length + newFiles.length > maxImages) {
        alert("画像は3枚まで選択できます。");
        updateImagePreview();
        return;
      }

      /* 新しい画像を追加 */
      selectedFiles.push(...newFiles);

      /* プレビューを更新 */
      updateImagePreview();
    });

    /* 初期状態ではプレビューを非表示 */
    imagePreview.hidden = true;
  }

/* 投稿入力チェック */
var submitPostBtn = document.querySelector(".submitPostBtn");
var postTitle = document.getElementById("postTitle");
var postText = document.getElementById("postText");
var payment = document.getElementById("payment");
var day = document.getElementById("day");
var tagGroup = document.querySelector(".tagGroup");

/* エラーを表示 */
function showPostError(element, message) {
  if (!element) return;

  var group = element.closest(".postFormGroup") || element;

  var oldError = group.querySelector(".postError");

  if (oldError) {
    oldError.remove();
  }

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

/* エラーを削除 */
function clearPostError(element) {
  if (!element) return;

  var group = element.closest(".postFormGroup") || element;
  var errorMessage = group.querySelector(".postError");

  if (errorMessage) {
    errorMessage.remove();
  }

  element.classList.remove("postInputError");
  element.removeAttribute("aria-invalid");
}

/* 全エラーを削除 */
function clearAllPostErrors() {
  [postTitle, postText, payment, day, tagGroup].forEach(function (element) {
    clearPostError(element);
  });
}

/* 投稿ボタンを押したとき */
if (submitPostBtn) {
  submitPostBtn.addEventListener("click", function (event) {
    clearAllPostErrors();

    var hasError = false;
    var firstError = null;

    /* タイトル未入力 */
    if (postTitle && postTitle.value.trim() === "") {
      showPostError(postTitle, "タイトルを入力してください。");
      hasError = true;
      firstError = firstError || postTitle;
    }

    /* 本文未入力 */
    if (postText && postText.value.trim() === "") {
      showPostError(postText, "本文を入力してください。");
      hasError = true;
      firstError = firstError || postText;
    }

    /* タグ未選択 */
    var selectedTagCount = document.querySelectorAll(".selectedTag").length;

    if (tagGroup && selectedTagCount === 0) {
      showPostError(tagGroup, "タグを1つ以上選択してください。");
      hasError = true;
      firstError = firstError || tagGroup;
    }

    /* 入札上限チェック */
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

    /* 納期未選択 */
    if (day && day.value === "") {
      showPostError(day, "納期を選択してください。");
      hasError = true;
      firstError = firstError || day;
    }

    /* エラーがある場合は投稿を中止 */
    if (hasError) {
      event.preventDefault();

      if (firstError) {
        firstError.scrollIntoView({
          behavior: "smooth",
          block: "center"
        });

        if (firstError !== tagGroup) {
          firstError.focus({ preventScroll: true });
        }
      }

      return;
    }

    /* エラーがなければFlask側の投稿処理へ進む */
  });
}

  /* 入力し直したらエラーを削除 */
  [postTitle, postText, payment, day].forEach(function (element) {
    if (!element) return;

    element.addEventListener("input", function () {
      clearPostError(element);
    });

    element.addEventListener("change", function () {
      clearPostError(element);
    });
  });

  /* タグを選択したらエラーを削除 */
  if (tagButtons.length > 0 && tagGroup) {
    tagButtons.forEach(function (button) {
      button.addEventListener("click", function () {
        if (document.querySelectorAll(".selectedTag").length > 0) {
          clearPostError(tagGroup);
        }
      });
    });
  }

});
# 用 GitHub Desktop 更新词库编辑器

本次在线包：`ime-dictionary-exporter-online-1.7.4.zip`。

## 第一次接入

在 GitHub Desktop 登录你的 GitHub 账号，选择 **File → Clone repository**，找到 **Mercury-sea/ime-dictionary-exporter**，选保存位置后点 **Clone**。

如果电脑里已经有以前用 Git 下载的仓库，可选择 **File → Add local repository**，选原文件夹，不用再次克隆。普通解压得到的源码文件夹不带 Git 历史，不能代替这一步。

## 这次更新

1. 确认 **Current repository** 是 `ime-dictionary-exporter`，**Current branch** 是 `main`。已有未提交修改时，先保留或提交，再点 **Fetch origin**；出现 **Pull origin** 时拉取最新代码。
2. 选择 **Repository → Show in Explorer** 打开仓库文件夹。
3. 把在线 ZIP 单独解压，将里面的文件和目录复制到仓库中，覆盖同名文件。`package.json` 应在同一层，不要再套一层文件夹；原来的 `.git` 文件夹保留。这里复制解压后的内容，不是把 ZIP 本身放进仓库。
4. 回到 GitHub Desktop，在 **Changes** 查看改动，**Summary** 填 `更新词库编辑器至 1.7.4`，点 **Commit to main**，再点 **Push origin**。
5. 在 GitHub 网页的 **Actions** 中等 **Deploy GitHub Pages** 完成，再刷新在线版。若之前已启用 Pages，无需重复设置；首次使用时，在 **Settings → Pages → Source** 选择 **GitHub Actions**。

日常代码更新可以全程使用 GitHub Desktop。已构建的 `dist/`、依赖和 ZIP 输出会被 `.gitignore` 忽略，Pages 工作流会自动构建。

## 提供本地版下载

在 GitHub 网页打开 **Releases → Draft a new release**，使用新标签 `v1.7.4`，上传 `ime-dictionary-exporter-offline-1.7.4.zip`。介绍可参考 [1.7.4 更新说明](1.7.4更新说明.md)。更新代码与上传 Release 附件是两步操作。

## 官方说明

- 克隆仓库：https://docs.github.com/en/desktop/adding-and-cloning-repositories/cloning-and-forking-repositories-from-github-desktop
- 添加已有本地仓库：https://docs.github.com/en/desktop/adding-and-cloning-repositories/adding-a-repository-from-your-local-computer-to-github-desktop
- 提交与检查修改：https://docs.github.com/en/desktop/making-changes-in-a-branch/committing-and-reviewing-changes-to-your-project-in-github-desktop
- 推送：https://docs.github.com/en/desktop/making-changes-in-a-branch/pushing-changes-to-github-from-github-desktop

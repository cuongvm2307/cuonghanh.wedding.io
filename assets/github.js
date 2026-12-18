// Lưu trữ ảnh/video và dữ liệu dòng thời gian vào repo GitHub qua GitHub API.
// Mỗi lần lưu = một commit (gồm các file media + data/timeline.json đã cập nhật).
(function () {
  const API = 'https://api.github.com';

  class GitHubStore {
    constructor({ owner, repo, branch, token, timelinePath }) {
      Object.assign(this, { owner, repo, branch, token, timelinePath });
    }

    async req(path, { method = 'GET', body, accept, raw } = {}) {
      const res = await fetch(`${API}/repos/${this.owner}/${this.repo}${path}`, {
        method,
        cache: 'no-store',
        headers: {
          Authorization: `Bearer ${this.token}`,
          Accept: accept || 'application/vnd.github+json',
          'X-GitHub-Api-Version': '2022-11-28',
          ...(body ? { 'Content-Type': 'application/json' } : {}),
        },
        body: body ? JSON.stringify(body) : undefined,
      });
      if (!res.ok) {
        let msg = `${res.status}`;
        try { msg += ' ' + ((await res.json()).message || ''); } catch (_) { /* bỏ qua */ }
        const err = new Error(explain(res.status, msg));
        err.status = res.status;
        throw err;
      }
      if (raw) return res.text();
      return res.status === 204 ? null : res.json();
    }

    // Kiểm tra mã truy cập có đọc được repo không
    async checkAccess() {
      const info = await this.req('');
      await this.req(`/git/ref/heads/${encodeURIComponent(this.branch)}`);
      return info;
    }

    async headCommit() {
      const ref = await this.req(`/git/ref/heads/${encodeURIComponent(this.branch)}`);
      const commit = await this.req(`/git/commits/${ref.object.sha}`);
      return { sha: ref.object.sha, tree: commit.tree.sha };
    }

    async readTimeline(ref) {
      try {
        const text = await this.req(
          `/contents/${this.timelinePath}?ref=${encodeURIComponent(ref || this.branch)}`,
          { accept: 'application/vnd.github.raw', raw: true });
        const data = JSON.parse(text);
        data.events = data.events || [];
        return data;
      } catch (e) {
        if (e.status === 404) return { version: 1, events: [] };
        throw e;
      }
    }

    // Tải nội dung file (dạng Blob) lên GitHub, trả về sha của blob
    async createBlob(blob) {
      const b64 = await blobToBase64(blob);
      const res = await this.req('/git/blobs', { method: 'POST', body: { content: b64, encoding: 'base64' } });
      return res.sha;
    }

    /**
     * Tạo một commit.
     * files: { 'đường/dẫn': blobSha (thêm/sửa) | null (xoá) }
     * mutate(timeline): sửa dữ liệu dòng thời gian, trả về dữ liệu mới.
     * Tự thử lại nếu có người khác vừa lưu cùng lúc.
     */
    async commit({ message, files = {}, mutate }) {
      for (let attempt = 0; attempt < 5; attempt++) {
        const head = await this.headCommit();
        const timeline = await this.readTimeline(head.sha);
        const updated = mutate ? (mutate(timeline) || timeline) : timeline;
        updated.updatedAt = new Date().toISOString();
        const json = JSON.stringify(updated, null, 2) + '\n';
        const jsonSha = await this.createBlob(new Blob([json], { type: 'application/json' }));

        const tree = Object.entries(files).map(([path, sha]) => ({ path, mode: '100644', type: 'blob', sha }));
        tree.push({ path: this.timelinePath, mode: '100644', type: 'blob', sha: jsonSha });

        const newTree = await this.req('/git/trees', { method: 'POST', body: { base_tree: head.tree, tree } });
        const newCommit = await this.req('/git/commits', {
          method: 'POST', body: { message, tree: newTree.sha, parents: [head.sha] },
        });
        try {
          await this.req(`/git/refs/heads/${encodeURIComponent(this.branch)}`, {
            method: 'PATCH', body: { sha: newCommit.sha, force: false },
          });
          return { commit: newCommit.sha, timeline: updated };
        } catch (e) {
          if (e.status !== 422 || attempt === 4) throw e;
          await new Promise((r) => setTimeout(r, 800 * (attempt + 1)));
        }
      }
      return null;
    }

    rawURL(path) {
      return `https://raw.githubusercontent.com/${this.owner}/${this.repo}/${this.branch}/${path}`;
    }
  }

  function blobToBase64(blob) {
    return new Promise((resolve, reject) => {
      const fr = new FileReader();
      fr.onload = () => resolve(String(fr.result).split(',')[1] || '');
      fr.onerror = () => reject(fr.error);
      fr.readAsDataURL(blob);
    });
  }

  function explain(status, msg) {
    if (status === 401) return 'Mã truy cập không đúng hoặc đã hết hạn. (' + msg + ')';
    if (status === 403) return 'Mã truy cập chưa có quyền ghi (Contents: Read and write) hoặc bị giới hạn. (' + msg + ')';
    if (status === 404) return 'Không tìm thấy repo/nhánh — kiểm tra mã đã được cấp quyền cho đúng repo chưa. (' + msg + ')';
    if (status === 413 || status === 422) return 'GitHub từ chối file (có thể file quá lớn). (' + msg + ')';
    return 'Lỗi GitHub: ' + msg;
  }

  window.GitHubStore = GitHubStore;
})();

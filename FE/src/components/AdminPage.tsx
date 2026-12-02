import { useEffect, useState, type FormEvent } from 'react'
import type { AlgorithmDetail, AlgorithmSummary, Category, Page, UserProfile } from '../models/api'
import {
  createAlgorithm,
  createBanner,
  createCategory,
  deleteAlgorithm,
  deleteBanner,
  deleteCategory,
  getAdminAlgorithms,
  getAdminBanners,
  getAdminCategories,
  getAdminUsers,
  getAlgorithmForAdmin,
  updateAlgorithm,
  updateBanner,
  updateCategory,
  updateUserRole,
  type AdminBanner,
  type AlgorithmPayload,
  type BannerPayload,
} from '../services/adminService'
import { ApiError } from '../services/apiClient'

type AdminTab = 'categories' | 'algorithms' | 'banners' | 'users'

type CategoryForm = { name: string; slug: string; description: string }
type BannerForm = BannerPayload
type AlgorithmForm = {
  slug: string
  category_id: string
  difficulty: AlgorithmSummary['difficulty']
  name: string
  summary: string
  theory: string
  pseudocode: string
  time_best: string
  time_average: string
  time_worst: string
  space: string
  tags: string
  has_simulation: boolean
}

const EMPTY_CATEGORY: CategoryForm = { name: '', slug: '', description: '' }
const EMPTY_BANNER: BannerForm = {
  title: '',
  image_url: '',
  link_url: '',
  sort_order: 0,
  is_active: true,
}
const EMPTY_ALGORITHM: AlgorithmForm = {
  slug: '',
  category_id: '',
  difficulty: 'EASY',
  name: '',
  summary: '',
  theory: '',
  pseudocode: '',
  time_best: '',
  time_average: '',
  time_worst: '',
  space: '',
  tags: '',
  has_simulation: false,
}

function messageFrom(error: unknown): string {
  if (error instanceof ApiError) return error.message
  if (error instanceof TypeError) return 'Không thể kết nối máy chủ. Hãy thử tải lại trang.'
  return error instanceof Error ? error.message : 'Đã xảy ra lỗi. Vui lòng thử lại.'
}

function algorithmPayload(form: AlgorithmForm, current: AlgorithmDetail | null): AlgorithmPayload {
  return {
    slug: form.slug.trim(),
    category_id: Number(form.category_id),
    difficulty: form.difficulty,
    name: form.name.trim(),
    summary: form.summary.trim(),
    theory: form.theory.trim(),
    pseudocode: form.pseudocode.trim(),
    complexity: {
      time_best: form.time_best.trim(),
      time_average: form.time_average.trim(),
      time_worst: form.time_worst.trim(),
      space: form.space.trim(),
    },
    has_simulation: form.has_simulation,
    tags: form.tags.split(',').map((tag) => tag.trim()).filter(Boolean),
    code_samples: current?.code_samples.map(({ language, code }) => ({ language, code })) ?? [],
    examples: current?.examples.map(({ title, input_data, expected_output, explanation, sort_order }) => ({
      title, input_data, expected_output, explanation, sort_order,
    })) ?? [],
    diagrams: current?.diagrams.map(({ title, diagram_type, source_text, image_url, sort_order }) => ({
      title, diagram_type, source_text, image_url, sort_order,
    })) ?? [],
    visualization_config: current?.visualization_config
      ? { ...current.visualization_config }
      : null,
  }
}

function formFromAlgorithm(item: AlgorithmDetail): AlgorithmForm {
  return {
    slug: item.slug,
    category_id: String(item.category_id),
    difficulty: item.difficulty,
    name: item.name,
    summary: item.summary,
    theory: item.theory,
    pseudocode: item.pseudocode,
    time_best: item.complexity.time_best,
    time_average: item.complexity.time_average,
    time_worst: item.complexity.time_worst,
    space: item.complexity.space,
    tags: item.tags.map((tag) => tag.name).join(', '),
    has_simulation: item.has_simulation,
  }
}

export default function AdminPage({ isAdmin, currentUserId }: { isAdmin: boolean; currentUserId: number }) {
  const [tab, setTab] = useState<AdminTab>('categories')
  const [categories, setCategories] = useState<Category[]>([])
  const [algorithms, setAlgorithms] = useState<Page<AlgorithmSummary> | null>(null)
  const [banners, setBanners] = useState<AdminBanner[]>([])
  const [users, setUsers] = useState<Page<UserProfile> | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const [categoryForm, setCategoryForm] = useState<CategoryForm>(EMPTY_CATEGORY)
  const [editingCategoryId, setEditingCategoryId] = useState<number | null>(null)
  const [algorithmForm, setAlgorithmForm] = useState<AlgorithmForm>(EMPTY_ALGORITHM)
  const [editingAlgorithm, setEditingAlgorithm] = useState<AlgorithmDetail | null>(null)
  const [editingAlgorithmId, setEditingAlgorithmId] = useState<number | null>(null)
  const [bannerForm, setBannerForm] = useState<BannerForm>(EMPTY_BANNER)
  const [editingBannerId, setEditingBannerId] = useState<number | null>(null)

  const [userSearchDraft, setUserSearchDraft] = useState('')
  const [userSearch, setUserSearch] = useState('')
  const [userPage, setUserPage] = useState(1)

  useEffect(() => {
    if (!isAdmin) {
      setLoading(false)
      return
    }
    let active = true
    setLoading(true)
    setError('')
    Promise.all([
      getAdminCategories(),
      getAdminAlgorithms(),
      getAdminBanners(),
      getAdminUsers(userPage, userSearch),
    ])
      .then(([nextCategories, nextAlgorithms, nextBanners, nextUsers]) => {
        if (!active) return
        setCategories(nextCategories)
        setAlgorithms(nextAlgorithms)
        setBanners(nextBanners)
        setUsers(nextUsers)
      })
      .catch((cause: unknown) => {
        if (active) setError(messageFrom(cause))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [isAdmin, reloadKey, userPage, userSearch])

  function reload() {
    setReloadKey((value) => value + 1)
  }

  function clearFeedback() {
    setError('')
    setNotice('')
  }

  async function submitCategory(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    clearFeedback()
    setSaving(true)
    try {
      const payload = {
        name: categoryForm.name.trim(),
        slug: categoryForm.slug.trim(),
        description: categoryForm.description.trim() || null,
      }
      if (editingCategoryId === null) await createCategory(payload)
      else await updateCategory(editingCategoryId, payload)
      setNotice(editingCategoryId === null ? 'Đã thêm danh mục.' : 'Đã cập nhật danh mục.')
      setCategoryForm(EMPTY_CATEGORY)
      setEditingCategoryId(null)
      reload()
    } catch (cause) {
      setError(messageFrom(cause))
    } finally {
      setSaving(false)
    }
  }

  async function removeCategory(category: Category) {
    if (!window.confirm(`Xóa danh mục "${category.name}"?`)) return
    clearFeedback()
    setSaving(true)
    try {
      await deleteCategory(category.id)
      setNotice('Đã xóa danh mục.')
      reload()
    } catch (cause) {
      setError(messageFrom(cause))
    } finally {
      setSaving(false)
    }
  }

  async function editAlgorithm(item: AlgorithmSummary) {
    clearFeedback()
    setSaving(true)
    try {
      const detail = await getAlgorithmForAdmin(item.slug)
      setEditingAlgorithm(detail)
      setEditingAlgorithmId(detail.id)
      setAlgorithmForm(formFromAlgorithm(detail))
      setNotice(`Đang chỉnh sửa ${detail.name}.`)
    } catch (cause) {
      setError(messageFrom(cause))
    } finally {
      setSaving(false)
    }
  }

  async function submitAlgorithm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    clearFeedback()
    setSaving(true)
    try {
      const payload = algorithmPayload(algorithmForm, editingAlgorithm)
      if (editingAlgorithmId === null) await createAlgorithm(payload)
      else await updateAlgorithm(editingAlgorithmId, payload)
      setNotice(editingAlgorithmId === null ? 'Đã thêm thuật toán.' : 'Đã cập nhật thuật toán.')
      setAlgorithmForm({ ...EMPTY_ALGORITHM, category_id: categories[0] ? String(categories[0].id) : '' })
      setEditingAlgorithm(null)
      setEditingAlgorithmId(null)
      reload()
    } catch (cause) {
      setError(messageFrom(cause))
    } finally {
      setSaving(false)
    }
  }

  async function removeAlgorithm(item: AlgorithmSummary) {
    if (!window.confirm(`Ẩn thuật toán "${item.name}" khỏi thư viện?`)) return
    clearFeedback()
    setSaving(true)
    try {
      await deleteAlgorithm(item.id)
      setNotice('Đã xóa mềm thuật toán khỏi thư viện.')
      if (editingAlgorithmId === item.id) {
        setEditingAlgorithm(null)
        setEditingAlgorithmId(null)
        setAlgorithmForm(EMPTY_ALGORITHM)
      }
      reload()
    } catch (cause) {
      setError(messageFrom(cause))
    } finally {
      setSaving(false)
    }
  }

  async function submitBanner(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    clearFeedback()
    setSaving(true)
    try {
      const payload = { ...bannerForm, title: bannerForm.title.trim() }
      if (editingBannerId === null) await createBanner(payload)
      else await updateBanner(editingBannerId, payload)
      setNotice(editingBannerId === null ? 'Đã thêm banner.' : 'Đã cập nhật banner.')
      setBannerForm(EMPTY_BANNER)
      setEditingBannerId(null)
      reload()
    } catch (cause) {
      setError(messageFrom(cause))
    } finally {
      setSaving(false)
    }
  }

  async function removeBanner(item: AdminBanner) {
    if (!window.confirm(`Xóa banner "${item.title}"?`)) return
    clearFeedback()
    setSaving(true)
    try {
      await deleteBanner(item.id)
      setNotice('Đã xóa banner.')
      reload()
    } catch (cause) {
      setError(messageFrom(cause))
    } finally {
      setSaving(false)
    }
  }

  async function changeRole(item: UserProfile, role: 'USER' | 'ADMIN') {
    if (item.role === role) return
    const verb = role === 'ADMIN' ? 'cấp quyền quản trị cho' : 'hạ quyền của'
    if (!window.confirm(`Bạn có chắc muốn ${verb} ${item.username}?`)) {
      reload()
      return
    }
    clearFeedback()
    setSaving(true)
    try {
      await updateUserRole(item.id, role)
      setNotice(`Đã đổi vai trò của ${item.username} thành ${role}.`)
      reload()
    } catch (cause) {
      setError(messageFrom(cause))
      reload()
    } finally {
      setSaving(false)
    }
  }

  function submitUserSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setUserPage(1)
    setUserSearch(userSearchDraft.trim())
  }

  if (!isAdmin) {
    return (
      <section className="content-panel admin-denied">
        <h2>Không có quyền truy cập</h2>
        <p>Trang quản trị chỉ dành cho tài khoản ADMIN.</p>
      </section>
    )
  }

  if (loading && !categories.length && !algorithms && !users) {
    return <div className="loading-state" role="status"><span className="loading-spinner" />Đang tải dữ liệu quản trị…</div>
  }

  return (
    <section className="admin-page">
      <div className="section-heading">
        <div>
          <span className="eyebrow">KHU VỰC ADMIN</span>
          <h2>Quản trị hệ thống</h2>
          <p>Quản lý nội dung và phân quyền tài khoản. API phía máy chủ vẫn kiểm tra quyền ADMIN.</p>
        </div>
        <button className="secondary-button" disabled={loading || saving} onClick={reload} type="button">Làm mới</button>
      </div>

      {error && <p className="notice-error" role="alert">{error}</p>}
      {notice && <p className="inline-notice" role="status">{notice}</p>}

      <div className="admin-tabs" role="tablist" aria-label="Nhóm quản trị">
        {([
          ['categories', 'Danh mục'],
          ['algorithms', 'Thuật toán'],
          ['banners', 'Banner'],
          ['users', 'Người dùng'],
        ] as const).map(([key, label]) => (
          <button
            aria-selected={tab === key}
            className={tab === key ? 'admin-tab is-active' : 'admin-tab'}
            key={key}
            onClick={() => setTab(key)}
            role="tab"
            type="button"
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'categories' && (
        <div className="admin-layout">
          <form className="content-panel admin-form" onSubmit={(event) => void submitCategory(event)}>
            <h3>{editingCategoryId === null ? 'Thêm danh mục' : 'Sửa danh mục'}</h3>
            <label>Tên danh mục<input maxLength={120} onChange={(event) => setCategoryForm({ ...categoryForm, name: event.target.value })} required value={categoryForm.name} /></label>
            <label>Slug<input maxLength={140} pattern="[a-z0-9]+(-[a-z0-9]+)*" onChange={(event) => setCategoryForm({ ...categoryForm, slug: event.target.value })} required value={categoryForm.slug} /></label>
            <label>Mô tả<textarea onChange={(event) => setCategoryForm({ ...categoryForm, description: event.target.value })} rows={3} value={categoryForm.description} /></label>
            <div className="admin-form-actions">
              <button className="primary-button" disabled={saving} type="submit">{saving ? 'Đang lưu…' : 'Lưu danh mục'}</button>
              {editingCategoryId !== null && <button className="secondary-button" onClick={() => { setEditingCategoryId(null); setCategoryForm(EMPTY_CATEGORY) }} type="button">Hủy sửa</button>}
            </div>
          </form>
          <div className="content-panel admin-list">
            <h3>Danh sách danh mục <span>{categories.length}</span></h3>
            {categories.length === 0 && <p className="empty-state">Chưa có danh mục.</p>}
            {categories.map((item) => (
              <article className="admin-row" key={item.id}>
                <div><strong>{item.name}</strong><small>/{item.slug} · {item.algorithm_count ?? 0} thuật toán</small></div>
                <div className="admin-row-actions">
                  <button className="secondary-button" onClick={() => { setEditingCategoryId(item.id); setCategoryForm({ name: item.name, slug: item.slug, description: item.description ?? '' }) }} type="button">Sửa</button>
                  <button className="danger-button" disabled={saving || (item.algorithm_count ?? 0) > 0} onClick={() => void removeCategory(item)} title={(item.algorithm_count ?? 0) > 0 ? 'Không thể xóa danh mục đang có thuật toán' : 'Xóa danh mục'} type="button">Xóa</button>
                </div>
              </article>
            ))}
          </div>
        </div>
      )}

      {tab === 'algorithms' && (
        <div className="admin-layout admin-layout-algorithms">
          <form className="content-panel admin-form" onSubmit={(event) => void submitAlgorithm(event)}>
            <h3>{editingAlgorithmId === null ? 'Thêm thuật toán' : 'Sửa thuật toán'}</h3>
            <div className="admin-form-grid">
              <label>Tên<input maxLength={160} onChange={(event) => setAlgorithmForm({ ...algorithmForm, name: event.target.value })} required value={algorithmForm.name} /></label>
              <label>Slug<input maxLength={150} pattern="[a-z0-9]+(-[a-z0-9]+)*" onChange={(event) => setAlgorithmForm({ ...algorithmForm, slug: event.target.value })} required value={algorithmForm.slug} /></label>
              <label>Danh mục<select onChange={(event) => setAlgorithmForm({ ...algorithmForm, category_id: event.target.value })} required value={algorithmForm.category_id}>
                <option value="">Chọn danh mục</option>{categories.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
              </select></label>
              <label>Độ khó<select onChange={(event) => setAlgorithmForm({ ...algorithmForm, difficulty: event.target.value as AlgorithmForm['difficulty'] })} value={algorithmForm.difficulty}>
                <option value="EASY">Dễ</option><option value="MEDIUM">Trung bình</option><option value="HARD">Nâng cao</option>
              </select></label>
            </div>
            <label>Tóm tắt<input maxLength={2000} onChange={(event) => setAlgorithmForm({ ...algorithmForm, summary: event.target.value })} required value={algorithmForm.summary} /></label>
            <label>Lý thuyết<textarea onChange={(event) => setAlgorithmForm({ ...algorithmForm, theory: event.target.value })} required rows={4} value={algorithmForm.theory} /></label>
            <label>Mã giả<textarea onChange={(event) => setAlgorithmForm({ ...algorithmForm, pseudocode: event.target.value })} required rows={4} value={algorithmForm.pseudocode} /></label>
            <fieldset className="admin-complexity">
              <legend>Độ phức tạp</legend>
              <label>Tốt nhất<input onChange={(event) => setAlgorithmForm({ ...algorithmForm, time_best: event.target.value })} required value={algorithmForm.time_best} /></label>
              <label>Trung bình<input onChange={(event) => setAlgorithmForm({ ...algorithmForm, time_average: event.target.value })} required value={algorithmForm.time_average} /></label>
              <label>Xấu nhất<input onChange={(event) => setAlgorithmForm({ ...algorithmForm, time_worst: event.target.value })} required value={algorithmForm.time_worst} /></label>
              <label>Bộ nhớ<input onChange={(event) => setAlgorithmForm({ ...algorithmForm, space: event.target.value })} required value={algorithmForm.space} /></label>
            </fieldset>
            <label>Tags, phân tách bằng dấu phẩy<input onChange={(event) => setAlgorithmForm({ ...algorithmForm, tags: event.target.value })} value={algorithmForm.tags} /></label>
            <label className="admin-checkbox"><input checked={algorithmForm.has_simulation} onChange={(event) => setAlgorithmForm({ ...algorithmForm, has_simulation: event.target.checked })} type="checkbox" /> Bật mô phỏng</label>
            {editingAlgorithm && <p className="admin-hint">Khi sửa, code samples, ví dụ, sơ đồ và cấu hình mô phỏng hiện có sẽ được giữ nguyên.</p>}
            <div className="admin-form-actions">
              <button className="primary-button" disabled={saving || categories.length === 0} type="submit">{saving ? 'Đang lưu…' : 'Lưu thuật toán'}</button>
              {editingAlgorithmId !== null && <button className="secondary-button" onClick={() => { setEditingAlgorithm(null); setEditingAlgorithmId(null); setAlgorithmForm(EMPTY_ALGORITHM) }} type="button">Hủy sửa</button>}
              {editingAlgorithmId === null && <button className="secondary-button" onClick={() => setAlgorithmForm({ ...EMPTY_ALGORITHM, category_id: categories[0] ? String(categories[0].id) : '' })} type="button">Xóa form</button>}
            </div>
          </form>
          <div className="content-panel admin-list">
            <h3>Thuật toán <span>{algorithms?.meta.total ?? 0}</span></h3>
            {algorithms?.data.map((item) => (
              <article className="admin-row" key={item.id}>
                <div><strong>{item.name}</strong><small>/{item.slug} · {item.category} · {item.difficulty}</small></div>
                <div className="admin-row-actions">
                  <button className="secondary-button" disabled={saving} onClick={() => void editAlgorithm(item)} type="button">Sửa</button>
                  <button className="danger-button" disabled={saving} onClick={() => void removeAlgorithm(item)} type="button">Xóa</button>
                </div>
              </article>
            ))}
            {!algorithms?.data.length && <p className="empty-state">Chưa có thuật toán.</p>}
          </div>
        </div>
      )}

      {tab === 'banners' && (
        <div className="admin-layout">
          <form className="content-panel admin-form" onSubmit={(event) => void submitBanner(event)}>
            <h3>{editingBannerId === null ? 'Thêm banner' : 'Sửa banner'}</h3>
            <label>Tiêu đề<input maxLength={160} onChange={(event) => setBannerForm({ ...bannerForm, title: event.target.value })} required value={bannerForm.title} /></label>
            <label>Đường dẫn hình ảnh<input maxLength={500} onChange={(event) => setBannerForm({ ...bannerForm, image_url: event.target.value })} placeholder="/images/banner.svg hoặc https://…" required value={bannerForm.image_url} /></label>
            <label>Liên kết đích<input maxLength={500} onChange={(event) => setBannerForm({ ...bannerForm, link_url: event.target.value })} placeholder="/algorithms hoặc https://…" required value={bannerForm.link_url} /></label>
            <label>Thứ tự<input onChange={(event) => setBannerForm({ ...bannerForm, sort_order: Number(event.target.value) })} type="number" value={bannerForm.sort_order} /></label>
            <label className="admin-checkbox"><input checked={bannerForm.is_active} onChange={(event) => setBannerForm({ ...bannerForm, is_active: event.target.checked })} type="checkbox" /> Hiển thị banner</label>
            <div className="admin-form-actions">
              <button className="primary-button" disabled={saving} type="submit">{saving ? 'Đang lưu…' : 'Lưu banner'}</button>
              {editingBannerId !== null && <button className="secondary-button" onClick={() => { setEditingBannerId(null); setBannerForm(EMPTY_BANNER) }} type="button">Hủy sửa</button>}
            </div>
          </form>
          <div className="content-panel admin-list">
            <h3>Banner trang chủ <span>{banners.length}</span></h3>
            {banners.map((item) => (
              <article className="admin-row" key={item.id}>
                <div><strong>{item.title}</strong><small>{item.is_active ? 'Đang hiển thị' : 'Đang ẩn'} · thứ tự {item.sort_order}</small></div>
                <div className="admin-row-actions">
                  <button className="secondary-button" onClick={() => { setEditingBannerId(item.id); setBannerForm({ title: item.title, image_url: item.image_url, link_url: item.link_url, sort_order: item.sort_order, is_active: item.is_active }) }} type="button">Sửa</button>
                  <button className="danger-button" disabled={saving} onClick={() => void removeBanner(item)} type="button">Xóa</button>
                </div>
              </article>
            ))}
            {!banners.length && <p className="empty-state">Chưa có banner.</p>}
          </div>
        </div>
      )}

      {tab === 'users' && (
        <section className="content-panel admin-list admin-users">
          <div className="section-heading"><div><h3>Quản lý vai trò</h3><p>Chỉ đổi được vai trò USER/ADMIN. Backend sẽ từ chối hạ quyền quản trị viên cuối cùng.</p></div></div>
          <form className="admin-user-search" onSubmit={submitUserSearch}>
            <label>Tìm theo tên đăng nhập/email<input onChange={(event) => setUserSearchDraft(event.target.value)} value={userSearchDraft} /></label>
            <button className="secondary-button" type="submit">Tìm</button>
          </form>
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead><tr><th>Tài khoản</th><th>Email</th><th>Ngày tạo</th><th>Vai trò</th></tr></thead>
              <tbody>
                {users?.data.map((item) => (
                  <tr key={item.id}>
                    <td>{item.username}</td><td>{item.email}</td><td>{new Date(item.created_at).toLocaleDateString('vi-VN')}</td>
                    <td><select aria-label={`Vai trò của ${item.username}`} disabled={saving || item.id === currentUserId} onChange={(event) => void changeRole(item, event.target.value as 'USER' | 'ADMIN')} title={item.id === currentUserId ? 'Một quản trị viên khác có thể đổi vai trò tài khoản này' : undefined} value={item.role ?? 'USER'}>
                      <option value="USER">USER</option><option value="ADMIN">ADMIN</option>
                    </select></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!users?.data.length && <p className="empty-state">Không tìm thấy người dùng.</p>}
          <div className="admin-pagination">
            <span>{users?.meta.total ?? 0} tài khoản · trang {users?.meta.page ?? userPage}</span>
            <div>
              <button className="secondary-button" disabled={userPage <= 1 || loading} onClick={() => setUserPage((page) => page - 1)} type="button">Trước</button>
              <button className="secondary-button" disabled={!users || userPage * users.meta.page_size >= users.meta.total || loading} onClick={() => setUserPage((page) => page + 1)} type="button">Sau</button>
            </div>
          </div>
        </section>
      )}
    </section>
  )
}

import { useEffect, useMemo, useState } from "react";
import { apiRequest } from "./api";
import "./index.css";

const STORAGE_KEY = "placement_portal_auth";
const VALID_TABS = ["home", "records", "contact"];

export default function App() {
  const [auth, setAuth] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY)) || { token: "", user: null };
    } catch {
      return { token: "", user: null };
    }
  });

  // Views: "portal" | "login" | "register"
  const [view, setView] = useState("portal");
  const [activeTab, setActiveTab] = useState("home");
  const [driveFilter, setDriveFilter] = useState("all");
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [showPlacedForm, setShowPlacedForm] = useState(false);
  const [logoError, setLogoError] = useState(false);

  const [loginForm, setLoginForm] = useState({ email: "", password: "" });
  const [regForm, setRegForm] = useState({
    name: "",
    prn: "",
    email: "",
    contactNumber: "",
    password: "",
    confirmPassword: "",
  });

  const [publicOverview, setPublicOverview] = useState({
    summary: {
      companiesArrived: 0,
      totalApplications: 0,
      studentsPlaced: 0,
      highestPackageLpa: 0,
    },
    placedStudents: [],
  });

  const [drives, setDrives] = useState([]);
  const [summary, setSummary] = useState(null);
  const [applyForm, setApplyForm] = useState({ branch: "CSE", cgpa: "8.4" });
  const [newDrive, setNewDrive] = useState({
    companyName: "",
    roleTitle: "",
    packageLpa: "",
    minCgpa: "",
    eligibleBranches: "CSE, IT, ENTC",
    driveDate: "",
    status: "upcoming",
  });

  const [placedForm, setPlacedForm] = useState({
    driveId: "",
    studentName: "",
    prn: "",
    branch: "CSE",
    roleTitle: "",
    packageLpa: "",
    status: "Selected",
  });

  const [statusMessage, setStatusMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [loading, setLoading] = useState(false);

  const currentUserId = String(auth.user?.id || auth.user?._id || "");

  const navigateTo = (nextView, nextTab = activeTab, replace = false) => {
    const safeTab = VALID_TABS.includes(nextTab) ? nextTab : "home";
    setErrorMessage("");
    setStatusMessage("");
    setView(nextView);
    setActiveTab(safeTab);

    const url = nextView === "portal" ? `#${safeTab}` : `#${nextView}`;
    const state = { view: nextView, activeTab: safeTab };
    if (replace) {
      window.history.replaceState(state, "", url);
    } else {
      window.history.pushState(state, "", url);
    }
  };

  useEffect(() => {
    const initialHash = window.location.hash.replace("#", "");
    if (initialHash === "login" || initialHash === "register") {
      setView(initialHash);
      window.history.replaceState({ view: initialHash, activeTab: "home" }, "", `#${initialHash}`);
    } else {
      const tab = VALID_TABS.includes(initialHash) ? initialHash : "home";
      setActiveTab(tab);
      window.history.replaceState({ view: "portal", activeTab: tab }, "", `#${tab}`);
    }

    const onPopState = (event) => {
      const state = event.state;
      setErrorMessage("");
      setStatusMessage("");
      if (state?.view) {
        setView(state.view);
        setActiveTab(VALID_TABS.includes(state.activeTab) ? state.activeTab : "home");
      } else {
        setView("portal");
        setActiveTab("home");
      }
    };

    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  const loadPublicOverview = async () => {
    setLoading(true);
    setErrorMessage("");
    try {
      const data = await apiRequest("/placements/public-overview");
      setPublicOverview({
        summary: data.summary || {
          companiesArrived: 0,
          totalApplications: 0,
          studentsPlaced: 0,
          highestPackageLpa: 0,
        },
        placedStudents: data.placedStudents || [],
      });
    } catch (err) {
      setErrorMessage(err.message);
    } finally {
      setLoading(false);
    }
  };

  const loadPortalData = async (activeToken) => {
    setLoading(true);
    setErrorMessage("");
    try {
      const [drivesRes, summaryRes] = await Promise.all([
        apiRequest("/placements", { token: activeToken }),
        apiRequest("/placements/summary", { token: activeToken }),
      ]);
      const records = drivesRes.records || [];
      setDrives(records);
      setSummary(summaryRes);
      if (records.length > 0) {
        setPlacedForm((prev) => ({
          ...prev,
          driveId: prev.driveId || records[0]._id,
        }));
      }
    } catch (err) {
      setErrorMessage(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (auth.token) {
      loadPortalData(auth.token);
    } else {
      loadPublicOverview();
    }
  }, [auth.token]);

  const tpoPlacedRows = useMemo(() => {
    const rows = [];
    for (const d of drives) {
      for (const p of d.placedStudents || []) {
        rows.push({
          id: `${d._id}-${p._id}`,
          driveId: d._id,
          placedId: p._id,
          studentName: p.studentName,
          prn: p.prn,
          branch: p.branch,
          companyName: d.companyName,
          roleTitle: p.roleTitle || d.roleTitle,
          packageLpa: p.packageLpa || d.packageLpa,
          status: p.status || "Selected",
        });
      }
    }
    return rows;
  }, [drives]);

  const filteredDrives = useMemo(() => {
    return drives.filter((drive) => {
      if (driveFilter === "all") return true;
      if (driveFilter === "applied") {
        return (drive.applicants || []).some((app) => String(app.student) === currentUserId);
      }
      return drive.status === driveFilter;
    });
  }, [drives, driveFilter, currentUserId]);

  const handleLogin = async (e) => {
    e.preventDefault();
    setErrorMessage("");
    setStatusMessage("");
    setLoading(true);
    try {
      const data = await apiRequest("/auth/login", {
        method: "POST",
        body: { email: loginForm.email, password: loginForm.password },
      });
      const nextAuth = { token: data.token, user: data.user };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(nextAuth));
      setAuth(nextAuth);
      setLoginForm({ email: "", password: "" });
      navigateTo("portal", "records", true);
      setStatusMessage(`Signed in as ${data.user.name}`);
    } catch (err) {
      setErrorMessage(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setErrorMessage("");
    setStatusMessage("");

    if (regForm.password !== regForm.confirmPassword) {
      setErrorMessage("Passwords do not match");
      return;
    }

    setLoading(true);
    try {
      const data = await apiRequest("/auth/register", {
        method: "POST",
        body: {
          name: regForm.name,
          prn: regForm.prn,
          email: regForm.email,
          contactNumber: regForm.contactNumber,
          password: regForm.password,
          role: "student",
        },
      });

      const nextAuth = { token: data.token, user: data.user };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(nextAuth));
      setAuth(nextAuth);
      setRegForm({
        name: "",
        prn: "",
        email: "",
        contactNumber: "",
        password: "",
        confirmPassword: "",
      });
      navigateTo("portal", "records", true);
      setStatusMessage(`Account created. Welcome, ${data.user.name}!`);
    } catch (err) {
      setErrorMessage(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem(STORAGE_KEY);
    setAuth({ token: "", user: null });
    setDrives([]);
    setSummary(null);
    setDriveFilter("all");
    setShowCreateForm(false);
    setShowPlacedForm(false);
    navigateTo("portal", "home", true);
    setStatusMessage("Signed out");
  };

  const handleApply = async (driveId) => {
    setErrorMessage("");
    setStatusMessage("");
    try {
      const res = await apiRequest(`/placements/${driveId}/apply`, {
        method: "POST",
        token: auth.token,
        body: { branch: applyForm.branch, cgpa: Number(applyForm.cgpa) },
      });
      setStatusMessage(res.message || "Application submitted");
      await loadPortalData(auth.token);
    } catch (err) {
      setErrorMessage(err.message);
    }
  };

  const handleCreateDrive = async (e) => {
    e.preventDefault();
    setErrorMessage("");
    setStatusMessage("");
    try {
      const branches = newDrive.eligibleBranches
        .split(",")
        .map((b) => b.trim().toUpperCase())
        .filter(Boolean);

      const created = await apiRequest("/placements", {
        method: "POST",
        token: auth.token,
        body: {
          companyName: newDrive.companyName,
          roleTitle: newDrive.roleTitle,
          packageLpa: Number(newDrive.packageLpa),
          minCgpa: newDrive.minCgpa === "" ? 0 : Number(newDrive.minCgpa),
          eligibleBranches: branches.length ? branches : ["CSE", "IT", "ENTC", "MECH"],
          driveDate: newDrive.driveDate,
          status: newDrive.status,
        },
      });

      setNewDrive({
        companyName: "",
        roleTitle: "",
        packageLpa: "",
        minCgpa: "",
        eligibleBranches: "CSE, IT, ENTC",
        driveDate: "",
        status: "upcoming",
      });
      setShowCreateForm(false);
      if (created?.record?._id) {
        setPlacedForm((prev) => ({ ...prev, driveId: created.record._id }));
      }
      setStatusMessage("Placement drive created");
      await loadPortalData(auth.token);
    } catch (err) {
      setErrorMessage(err.message);
    }
  };

  const handleDeleteDrive = async (driveId) => {
    setErrorMessage("");
    setStatusMessage("");
    try {
      await apiRequest(`/placements/${driveId}`, { method: "DELETE", token: auth.token });
      setStatusMessage("Placement drive deleted");
      await loadPortalData(auth.token);
    } catch (err) {
      setErrorMessage(err.message);
    }
  };

  const handleApplicantStatus = async (driveId, studentId, status) => {
    setErrorMessage("");
    setStatusMessage("");
    try {
      await apiRequest(`/placements/${driveId}/applicants/${studentId}`, {
        method: "PATCH",
        token: auth.token,
        body: { status },
      });
      setStatusMessage(`Status updated to ${status}`);
      await loadPortalData(auth.token);
    } catch (err) {
      setErrorMessage(err.message);
    }
  };

  const handleAddPlacedStudent = async (e) => {
    e.preventDefault();
    setErrorMessage("");
    setStatusMessage("");
    try {
      await apiRequest(`/placements/${placedForm.driveId}/placed-students`, {
        method: "POST",
        token: auth.token,
        body: {
          studentName: placedForm.studentName,
          prn: placedForm.prn,
          branch: placedForm.branch,
          roleTitle: placedForm.roleTitle,
          packageLpa: placedForm.packageLpa === "" ? undefined : Number(placedForm.packageLpa),
          status: placedForm.status,
        },
      });
      setPlacedForm((prev) => ({
        ...prev,
        studentName: "",
        prn: "",
        roleTitle: "",
        packageLpa: "",
        status: "Selected",
      }));
      setShowPlacedForm(false);
      setStatusMessage("Placed student record saved");
      await loadPortalData(auth.token);
    } catch (err) {
      setErrorMessage(err.message);
    }
  };

  const handleDeletePlacedStudent = async (driveId, placedId) => {
    setErrorMessage("");
    setStatusMessage("");
    try {
      await apiRequest(`/placements/${driveId}/placed-students/${placedId}`, {
        method: "DELETE",
        token: auth.token,
      });
      setStatusMessage("Placed student record removed");
      await loadPortalData(auth.token);
    } catch (err) {
      setErrorMessage(err.message);
    }
  };

  if (view === "register" && !auth.token) {
    return (
      <div className="auth-stage">
        <div className="auth-card">
          <h2>Create an Account</h2>
          <p className="auth-subtext">Sign up to start your placement journey</p>
          {errorMessage && <div className="msg-err">{errorMessage}</div>}
          <form onSubmit={handleRegister} className="auth-inputs">
            <input className="auth-input" type="text" placeholder="Full Name" value={regForm.name} onChange={(e) => setRegForm((p) => ({ ...p, name: e.target.value }))} required />
            <input className="auth-input" type="text" placeholder="Permanent register Number (PRN)" value={regForm.prn} onChange={(e) => setRegForm((p) => ({ ...p, prn: e.target.value }))} required />
            <input className="auth-input" type="email" placeholder="Email" value={regForm.email} onChange={(e) => setRegForm((p) => ({ ...p, email: e.target.value }))} required />
            <input className="auth-input" type="tel" placeholder="Contact Number" value={regForm.contactNumber} onChange={(e) => setRegForm((p) => ({ ...p, contactNumber: e.target.value }))} required />
            <input className="auth-input" type="password" placeholder="Create Password" value={regForm.password} onChange={(e) => setRegForm((p) => ({ ...p, password: e.target.value }))} required />
            <input className="auth-input" type="password" placeholder="Confirm Password" value={regForm.confirmPassword} onChange={(e) => setRegForm((p) => ({ ...p, confirmPassword: e.target.value }))} required />
            <button type="submit" className="auth-submit" disabled={loading}>
              {loading ? "Creating Account..." : "Sign Up"}
            </button>
          </form>
          <div className="auth-links">
            <span>
              Already have an account?{" "}
              <button type="button" className="link-btn" onClick={() => navigateTo("login")}>
                Sign In
              </button>
            </span>
            <button type="button" className="link-btn" onClick={() => navigateTo("portal", "home")}>
              Back to Home
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (view === "login" && !auth.token) {
    return (
      <div className="auth-stage">
        <div className="auth-card">
          <h2>Sign In</h2>
          <p className="auth-subtext">Access your TKIET placement portal account</p>
          {errorMessage && <div className="msg-err">{errorMessage}</div>}
          <form onSubmit={handleLogin} className="auth-inputs">
            <input className="auth-input" type="email" placeholder="Email" value={loginForm.email} onChange={(e) => setLoginForm((p) => ({ ...p, email: e.target.value }))} required />
            <input className="auth-input" type="password" placeholder="Password" value={loginForm.password} onChange={(e) => setLoginForm((p) => ({ ...p, password: e.target.value }))} required />
            <button type="submit" className="auth-submit" disabled={loading}>
              {loading ? "Signing In..." : "Sign In"}
            </button>
          </form>
          <div className="auth-links">
            <span>
              Don&apos;t have an account?{" "}
              <button type="button" className="link-btn" onClick={() => navigateTo("register")}>
                Sign Up
              </button>
            </span>
            <button type="button" className="link-btn" onClick={() => navigateTo("portal", "home")}>
              Back to Home
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="tkiet-shell">
      <header className="tkiet-header">
        <div className="tkiet-logo">
          {!logoError ? (
            <img src="/tkiet_logo.jpg" alt="TKIET Logo" onError={() => setLogoError(true)} />
          ) : (
            <span className="tkiet-logo-fallback">TKIET</span>
          )}
        </div>
        <div className="tkiet-header-body">
          <h1>Tatyasaheb Kore Institute of Engineering and Technology</h1>
        </div>
      </header>

      <div className="tkiet-workspace">
        <aside className="tkiet-card">
          <h2 className="sidebar-title">Menu</h2>
          <div className="sidebar-menu">
            <button type="button" className={`sidebar-item ${activeTab === "home" ? "active" : ""}`} onClick={() => navigateTo("portal", "home")}>Home</button>
            <button type="button" className={`sidebar-item ${activeTab === "records" ? "active" : ""}`} onClick={() => navigateTo("portal", "records")}>Records</button>
            <button type="button" className={`sidebar-item ${activeTab === "contact" ? "active" : ""}`} onClick={() => navigateTo("portal", "contact")}>Contact Us</button>
            {auth.token ? (
              <button type="button" className="sidebar-item" onClick={handleLogout}>Sign Out</button>
            ) : (
              <>
                <button type="button" className="sidebar-item" onClick={() => navigateTo("login")}>Sign In</button>
                <button type="button" className="sidebar-item" onClick={() => navigateTo("register")}>Register</button>
              </>
            )}
          </div>

          {auth.token && (
            <>
              <h2 className="sidebar-title" style={{ marginTop: "22px" }}>
                {auth.user?.role === "tpo" ? "TPO Controls" : "Drive Filters"}
              </h2>
              <div className="sidebar-menu">
                {auth.user?.role === "tpo" && (
                  <>
                    <button
                      type="button"
                      className={`sidebar-item ${showCreateForm ? "active" : ""}`}
                      onClick={() => { setActiveTab("records"); setShowCreateForm((p) => !p); setShowPlacedForm(false); }}
                    >
                      {showCreateForm ? "Close Drive Form" : "+ Publish New Drive"}
                    </button>
                    <button
                      type="button"
                      className={`sidebar-item ${showPlacedForm ? "active" : ""}`}
                      onClick={() => { setActiveTab("records"); setShowPlacedForm((p) => !p); setShowCreateForm(false); }}
                    >
                      {showPlacedForm ? "Close Placed Form" : "+ Add Placed Student"}
                    </button>
                  </>
                )}
                {[
                  { id: "all", label: "All Drives" },
                  { id: "upcoming", label: "Upcoming" },
                  { id: "ongoing", label: "Ongoing" },
                  ...(auth.user?.role === "student" ? [{ id: "applied", label: "My Applications" }] : [{ id: "completed", label: "Completed" }]),
                ].map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={`sidebar-item ${!showCreateForm && !showPlacedForm && driveFilter === item.id ? "active" : ""}`}
                    onClick={() => { setActiveTab("records"); setShowCreateForm(false); setShowPlacedForm(false); setDriveFilter(item.id); }}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </>
          )}

          {auth.user?.role === "student" && (
            <>
              <h2 className="sidebar-title" style={{ marginTop: "22px" }}>My Eligibility</h2>
              <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                <input className="auth-input" type="text" placeholder="Branch (e.g. CSE)" value={applyForm.branch} onChange={(e) => setApplyForm((p) => ({ ...p, branch: e.target.value }))} />
                <input className="auth-input" type="number" step="0.01" min="0" max="10" placeholder="CGPA (e.g. 8.4)" value={applyForm.cgpa} onChange={(e) => setApplyForm((p) => ({ ...p, cgpa: e.target.value }))} />
              </div>
            </>
          )}

          {auth.user && (
            <p style={{ marginTop: "18px", fontSize: "0.85rem", color: "#64748b" }}>
              Signed in as <strong>{auth.user.name}</strong> ({auth.user.role.toUpperCase()})
            </p>
          )}
        </aside>

        <main className="tkiet-card">
          {statusMessage && <div className="msg-ok">{statusMessage}</div>}
          {errorMessage && <div className="msg-err">{errorMessage}</div>}

          {activeTab === "home" && (
            <section>
              <h2>TKIET Placement Portal</h2>
              <p>View active recruitment drives, check CGPA and branch eligibility, submit applications, and track placement statistics.</p>
              {!auth.token ? (
                <div style={{ display: "flex", flexDirection: "column", gap: "16px", marginTop: "14px" }}>
                  <div className="kpi-strip" style={{ margin: 0, gridTemplateColumns: "repeat(3, minmax(0, 1fr))" }}>
                    <div className="kpi-tile"><span>Companies Arrived</span><strong>{publicOverview.summary.companiesArrived}</strong></div>
                    <div className="kpi-tile"><span>Applications</span><strong>{publicOverview.summary.totalApplications}</strong></div>
                    <div className="kpi-tile"><span>Students Placed</span><strong>{publicOverview.summary.studentsPlaced}</strong></div>
                  </div>
                  <div className="drive-box" style={{ marginBottom: 0 }}>
                    <h3 style={{ margin: "0 0 8px" }}>Training &amp; Placement Cell Highlights</h3>
                    <p style={{ margin: "0 0 8px", color: "#475569", fontSize: "0.92rem" }}>
                      Highest recorded package: <strong>{publicOverview.summary.highestPackageLpa} LPA</strong>.
                    </p>
                    <p style={{ margin: 0, color: "#475569", fontSize: "0.92rem" }}>
                      Open <strong>Records</strong> to inspect the TPO-published placed students directory.
                    </p>
                  </div>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: "10px" }}>
                    <button type="button" className="action-btn" onClick={() => navigateTo("portal", "records")}>View Placement Records</button>
                    <button type="button" className="tkiet-pill" onClick={() => navigateTo("login")}>Sign In</button>
                    <button type="button" className="tkiet-pill" onClick={() => navigateTo("register")}>Create Account</button>
                  </div>
                </div>
              ) : (
                <button type="button" className="action-btn" style={{ marginTop: "12px" }} onClick={() => navigateTo("portal", "records")}>
                  Open Placement Records
                </button>
              )}
            </section>
          )}

          {activeTab === "records" && (
            <section>
              <h2>Placement Records</h2>
              {!auth.token ? (
                <>
                  <div className="kpi-strip" style={{ gridTemplateColumns: "repeat(3, minmax(0, 1fr))" }}>
                    <div className="kpi-tile"><span>Companies Arrived</span><strong>{publicOverview.summary.companiesArrived}</strong></div>
                    <div className="kpi-tile"><span>Applications</span><strong>{publicOverview.summary.totalApplications}</strong></div>
                    <div className="kpi-tile"><span>Students Placed</span><strong>{publicOverview.summary.studentsPlaced}</strong></div>
                  </div>
                  <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "10px" }}>
                    <h3 style={{ margin: 0 }}>Placed Students Directory</h3>
                    <div style={{ display: "flex", gap: "8px" }}>
                      <button type="button" className="action-btn" onClick={() => navigateTo("login")}>Sign In to Apply</button>
                      <button type="button" className="tkiet-pill" onClick={() => navigateTo("register")}>Register</button>
                    </div>
                  </div>
                  {loading ? (
                    <p>Loading placed students...</p>
                  ) : publicOverview.placedStudents.length === 0 ? (
                    <p style={{ marginTop: "12px", color: "#475569" }}>No placed student records have been published by the TPO yet.</p>
                  ) : (
                    <div className="app-table-wrap">
                      <table className="app-table">
                        <thead>
                          <tr>
                            <th>Student Name</th>
                            <th>PRN</th>
                            <th>Branch</th>
                            <th>Company</th>
                            <th>Role</th>
                            <th>Package</th>
                            <th>Status</th>
                          </tr>
                        </thead>
                        <tbody>
                          {publicOverview.placedStudents.map((row) => (
                            <tr key={row.id}>
                              <td><strong>{row.studentName}</strong></td>
                              <td>{row.prn}</td>
                              <td>{row.branch}</td>
                              <td>{row.companyName}</td>
                              <td>{row.roleTitle}</td>
                              <td>{row.packageLpa} LPA</td>
                              <td><span className="status-tag">{row.status}</span></td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </>
              ) : (
                <>
                  {summary && (
                    <div className="kpi-strip">
                      <div className="kpi-tile"><span>Total Drives</span><strong>{summary.totalDrives}</strong></div>
                      <div className="kpi-tile"><span>Applications</span><strong>{summary.totalApplications}</strong></div>
                      <div className="kpi-tile"><span>Highest Package</span><strong>{summary.highestPackageLpa} LPA</strong></div>
                      <div className="kpi-tile"><span>Average Package</span><strong>{summary.avgPackageLpa} LPA</strong></div>
                    </div>
                  )}

                  {auth.user?.role === "tpo" && showCreateForm && (
                    <form onSubmit={handleCreateDrive} className="inline-grid">
                      <input className="auth-input" type="text" placeholder="Company Name" value={newDrive.companyName} onChange={(e) => setNewDrive((p) => ({ ...p, companyName: e.target.value }))} required />
                      <input className="auth-input" type="text" placeholder="Role Title" value={newDrive.roleTitle} onChange={(e) => setNewDrive((p) => ({ ...p, roleTitle: e.target.value }))} required />
                      <input className="auth-input" type="number" step="0.1" placeholder="Package (LPA)" value={newDrive.packageLpa} onChange={(e) => setNewDrive((p) => ({ ...p, packageLpa: e.target.value }))} required />
                      <input className="auth-input" type="number" step="0.01" placeholder="Minimum CGPA" value={newDrive.minCgpa} onChange={(e) => setNewDrive((p) => ({ ...p, minCgpa: e.target.value }))} />
                      <input className="auth-input" type="text" placeholder="Branches (CSE, IT, ENTC)" value={newDrive.eligibleBranches} onChange={(e) => setNewDrive((p) => ({ ...p, eligibleBranches: e.target.value }))} />
                      <input className="auth-input" type="date" value={newDrive.driveDate} onChange={(e) => setNewDrive((p) => ({ ...p, driveDate: e.target.value }))} required />
                      <select className="auth-input" value={newDrive.status} onChange={(e) => setNewDrive((p) => ({ ...p, status: e.target.value }))}>
                        <option value="upcoming">Upcoming</option>
                        <option value="ongoing">Ongoing</option>
                        <option value="completed">Completed</option>
                      </select>
                      <button type="submit" className="action-btn">Add Drive</button>
                    </form>
                  )}

                  {auth.user?.role === "tpo" && showPlacedForm && (
                    <form onSubmit={handleAddPlacedStudent} className="inline-grid">
                      <select className="auth-input" value={placedForm.driveId} onChange={(e) => setPlacedForm((p) => ({ ...p, driveId: e.target.value }))} required>
                        <option value="">Select Company Drive</option>
                        {drives.map((d) => (
                          <option key={d._id} value={d._id}>{d.companyName} — {d.roleTitle}</option>
                        ))}
                      </select>
                      <input className="auth-input" type="text" placeholder="Student Name" value={placedForm.studentName} onChange={(e) => setPlacedForm((p) => ({ ...p, studentName: e.target.value }))} required />
                      <input className="auth-input" type="text" placeholder="PRN" value={placedForm.prn} onChange={(e) => setPlacedForm((p) => ({ ...p, prn: e.target.value }))} required />
                      <input className="auth-input" type="text" placeholder="Branch (e.g. CSE)" value={placedForm.branch} onChange={(e) => setPlacedForm((p) => ({ ...p, branch: e.target.value }))} required />
                      <input className="auth-input" type="text" placeholder="Role (optional)" value={placedForm.roleTitle} onChange={(e) => setPlacedForm((p) => ({ ...p, roleTitle: e.target.value }))} />
                      <input className="auth-input" type="number" step="0.1" placeholder="Package LPA (optional)" value={placedForm.packageLpa} onChange={(e) => setPlacedForm((p) => ({ ...p, packageLpa: e.target.value }))} />
                      <select className="auth-input" value={placedForm.status} onChange={(e) => setPlacedForm((p) => ({ ...p, status: e.target.value }))}>
                        <option value="Selected">Selected</option>
                        <option value="Offer Accepted">Offer Accepted</option>
                        <option value="Joined">Joined</option>
                      </select>
                      <button type="submit" className="action-btn">Save Placed Student</button>
                    </form>
                  )}

                  {auth.user?.role === "tpo" && tpoPlacedRows.length > 0 && (
                    <div className="drive-box">
                      <div className="drive-box-top">
                        <h3>Published Placed Students ({tpoPlacedRows.length})</h3>
                      </div>
                      <div className="app-table-wrap">
                        <table className="app-table">
                          <thead>
                            <tr>
                              <th>Student Name</th>
                              <th>PRN</th>
                              <th>Branch</th>
                              <th>Company</th>
                              <th>Package</th>
                              <th>Status</th>
                              <th>Action</th>
                            </tr>
                          </thead>
                          <tbody>
                            {tpoPlacedRows.map((row) => (
                              <tr key={row.id}>
                                <td><strong>{row.studentName}</strong></td>
                                <td>{row.prn}</td>
                                <td>{row.branch}</td>
                                <td>{row.companyName}</td>
                                <td>{row.packageLpa} LPA</td>
                                <td>{row.status}</td>
                                <td>
                                  <button type="button" className="danger-btn" onClick={() => handleDeletePlacedStudent(row.driveId, row.placedId)}>
                                    Remove
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}

                  {loading ? (
                    <p>Loading drives...</p>
                  ) : filteredDrives.length === 0 ? (
                    <p>No drives found for the selected filter.</p>
                  ) : (
                    filteredDrives.map((drive) => {
                      const myApp = (drive.applicants || []).find((app) => String(app.student) === currentUserId);
                      return (
                        <article key={drive._id} className="drive-box">
                          <div className="drive-box-top">
                            <h3>{drive.companyName} — {drive.roleTitle}</h3>
                            <span className="status-tag">{drive.status}</span>
                          </div>
                          <p style={{ margin: "0 0 8px", color: "#475569", fontSize: "0.92rem" }}>
                            Package: <strong>{drive.packageLpa} LPA</strong> | Min CGPA: <strong>{drive.minCgpa}</strong> | Branches: {(drive.eligibleBranches || []).join(", ")}
                          </p>
                          <p style={{ margin: "0 0 12px", color: "#475569", fontSize: "0.9rem" }}>
                            Drive Date: {new Date(drive.driveDate).toLocaleDateString()} | Applicants: {drive.applicants?.length || 0} | Placed: {drive.placedStudents?.length || 0}
                          </p>
                          {auth.user?.role === "student" && (
                            <button type="button" className="action-btn" disabled={Boolean(myApp)} onClick={() => handleApply(drive._id)}>
                              {myApp ? `Applied (${myApp.status})` : "Apply Now"}
                            </button>
                          )}
                          {auth.user?.role === "tpo" && (
                            <>
                              <button type="button" className="danger-btn" onClick={() => handleDeleteDrive(drive._id)}>Delete Drive</button>
                              {drive.applicants && drive.applicants.length > 0 && (
                                <div className="app-table-wrap">
                                  <table className="app-table">
                                    <thead>
                                      <tr>
                                        <th>Student ID</th>
                                        <th>Branch</th>
                                        <th>CGPA</th>
                                        <th>Status</th>
                                      </tr>
                                    </thead>
                                    <tbody>
                                      {drive.applicants.map((app) => {
                                        const sid = String(app.student);
                                        return (
                                          <tr key={sid}>
                                            <td>{sid}</td>
                                            <td>{app.branch}</td>
                                            <td>{app.cgpa}</td>
                                            <td>
                                              <select className="auth-input" style={{ height: "34px", maxWidth: "150px" }} value={app.status} onChange={(e) => handleApplicantStatus(drive._id, sid, e.target.value)}>
                                                <option value="applied">Applied</option>
                                                <option value="shortlisted">Shortlisted</option>
                                                <option value="selected">Selected</option>
                                                <option value="rejected">Rejected</option>
                                              </select>
                                            </td>
                                          </tr>
                                        );
                                      })}
                                    </tbody>
                                  </table>
                                </div>
                              )}
                            </>
                          )}
                        </article>
                      );
                    })
                  )}
                </>
              )}
            </section>
          )}

          {activeTab === "contact" && (
            <section>
              <h2>Contact Training &amp; Placement Cell</h2>
              <p>Tatyasaheb Kore Institute of Engineering and Technology, Warananagar.</p>
              <p>Email: placement@tkiet.edu</p>
            </section>
          )}
        </main>
      </div>
    </div>
  );
}
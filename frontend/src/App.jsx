import { useEffect, useMemo, useState } from "react";
import { apiRequest } from "./api";
import "./index.css";

const STORAGE_KEY = "placement_portal_auth";

export default function App() {
  const [auth, setAuth] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY)) || { token: "", user: null };
    } catch {
      return { token: "", user: null };
    }
  });

  const [activeTab, setActiveTab] = useState("home");
  const [logoFailed, setLogoFailed] = useState(false);

  // Auth form state
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  // Portal data state
  const [drives, setDrives] = useState([]);
  const [summary, setSummary] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  // Student application profile state
  const [applyForm, setApplyForm] = useState({ branch: "CSE", cgpa: "8.4" });

  // TPO create drive form state
  const [newDrive, setNewDrive] = useState({
    companyName: "",
    roleTitle: "",
    packageLpa: "",
    minCgpa: "",
    eligibleBranches: "CSE, IT, ENTC",
    driveDate: "",
    status: "upcoming",
  });

  const [statusMessage, setStatusMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [loading, setLoading] = useState(false);

  const currentUserId = String(auth.user?.id || auth.user?._id || "");

  const loadPortalData = async (activeToken) => {
    setLoading(true);
    setErrorMessage("");
    try {
      const [drivesRes, summaryRes] = await Promise.all([
        apiRequest("/placements", { token: activeToken }),
        apiRequest("/placements/summary", { token: activeToken }),
      ]);
      setDrives(drivesRes.records || []);
      setSummary(summaryRes);
    } catch (err) {
      setErrorMessage(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (auth.token) {
      loadPortalData(auth.token);
    }
  }, [auth.token]);

  const filteredDrives = useMemo(() => {
    return drives.filter((drive) => {
      const matchesStatus = statusFilter === "all" || drive.status === statusFilter;
      const query = searchTerm.trim().toLowerCase();
      const matchesSearch =
        !query ||
        drive.companyName?.toLowerCase().includes(query) ||
        drive.roleTitle?.toLowerCase().includes(query) ||
        (drive.eligibleBranches || []).some((b) => b.toLowerCase().includes(query));
      return matchesStatus && matchesSearch;
    });
  }, [drives, searchTerm, statusFilter]);

  const handleLogin = async (e) => {
    e.preventDefault();
    setErrorMessage("");
    setStatusMessage("");
    setLoading(true);
    try {
      const data = await apiRequest("/auth/login", {
        method: "POST",
        body: { email, password },
      });
      const nextAuth = { token: data.token, user: data.user };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(nextAuth));
      setAuth(nextAuth);
      setEmail("");
      setPassword("");
      setActiveTab("records");
      setStatusMessage(`Signed in as ${data.user.name}`);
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
    setActiveTab("home");
    setStatusMessage("You have been signed out.");
    setErrorMessage("");
  };

  const handleApply = async (driveId) => {
    setErrorMessage("");
    setStatusMessage("");
    try {
      const res = await apiRequest(`/placements/${driveId}/apply`, {
        method: "POST",
        token: auth.token,
        body: {
          branch: applyForm.branch,
          cgpa: Number(applyForm.cgpa),
        },
      });
      setStatusMessage(res.message || "Application submitted successfully.");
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
      const branchesArray = newDrive.eligibleBranches
        .split(",")
        .map((b) => b.trim().toUpperCase())
        .filter(Boolean);

      await apiRequest("/placements", {
        method: "POST",
        token: auth.token,
        body: {
          companyName: newDrive.companyName,
          roleTitle: newDrive.roleTitle,
          packageLpa: Number(newDrive.packageLpa),
          minCgpa: newDrive.minCgpa === "" ? 0 : Number(newDrive.minCgpa),
          eligibleBranches: branchesArray.length ? branchesArray : ["CSE", "IT", "ENTC", "MECH"],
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
      setStatusMessage("New placement drive published.");
      await loadPortalData(auth.token);
    } catch (err) {
      setErrorMessage(err.message);
    }
  };

  const handleDeleteDrive = async (driveId) => {
    setErrorMessage("");
    setStatusMessage("");
    try {
      await apiRequest(`/placements/${driveId}`, {
        method: "DELETE",
        token: auth.token,
      });
      setStatusMessage("Placement drive removed.");
      await loadPortalData(auth.token);
    } catch (err) {
      setErrorMessage(err.message);
    }
  };

  const handleApplicantStatusChange = async (driveId, studentId, nextStatus) => {
    setErrorMessage("");
    setStatusMessage("");
    try {
      await apiRequest(`/placements/${driveId}/applicants/${studentId}`, {
        method: "PATCH",
        token: auth.token,
        body: { status: nextStatus },
      });
      setStatusMessage(`Applicant status updated to ${nextStatus}.`);
      await loadPortalData(auth.token);
    } catch (err) {
      setErrorMessage(err.message);
    }
  };

  return (
    <div className="portal-shell">
      <header className="institute-header">
        <div className="header-left">
          <div className="crest-wrapper">
            {!logoFailed ? (
              <img
                src="/tkiet-logo.png"
                alt="TKIET Emblem"
                onError={() => setLogoFailed(true)}
              />
            ) : (
              <span className="crest-fallback">TKIET</span>
            )}
          </div>

          <div className="institute-meta">
            <h1>Tatyasaheb Kore Institute of Engineering and Technology</h1>
            <p className="institute-subtitle">
              Training &amp; Placement Cell — Campus Recruitment Management Portal
            </p>
            <nav className="pill-nav" aria-label="Primary Navigation">
              <button
                type="button"
                className={`pill-btn ${activeTab === "home" ? "active" : ""}`}
                onClick={() => setActiveTab("home")}
              >
                Home
              </button>
              <button
                type="button"
                className={`pill-btn ${activeTab === "records" ? "active" : ""}`}
                onClick={() => setActiveTab("records")}
              >
                Records
              </button>
              <button
                type="button"
                className={`pill-btn ${activeTab === "contact" ? "active" : ""}`}
                onClick={() => setActiveTab("contact")}
              >
                Contact Us
              </button>
              {auth.token ? (
                <button type="button" className="pill-btn" onClick={handleLogout}>
                  Sign Out
                </button>
              ) : (
                <button
                  type="button"
                  className={`pill-btn ${activeTab === "signin" ? "active" : ""}`}
                  onClick={() => setActiveTab("signin")}
                >
                  Sign In
                </button>
              )}
            </nav>
          </div>
        </div>

        {auth.user && (
          <div className="user-chip">
            <span className="user-chip-name">{auth.user.name}</span>
            <span className="role-pill">{auth.user.role}</span>
          </div>
        )}
      </header>

      <div className="workspace">
        <aside className="panel sidebar-panel">
          <h2 className="sidebar-heading">Portal Navigation</h2>
          <div className="sidebar-nav">
            <button
              type="button"
              className={`sidebar-link ${activeTab === "home" ? "active" : ""}`}
              onClick={() => setActiveTab("home")}
            >
              <span>Overview</span>
            </button>
            <button
              type="button"
              className={`sidebar-link ${activeTab === "records" ? "active" : ""}`}
              onClick={() => setActiveTab("records")}
            >
              <span>Placement Records</span>
              {drives.length > 0 && <span>{drives.length}</span>}
            </button>
            <button
              type="button"
              className={`sidebar-link ${activeTab === "contact" ? "active" : ""}`}
              onClick={() => setActiveTab("contact")}
            >
              <span>Placement Cell</span>
            </button>
            {!auth.token && (
              <button
                type="button"
                className={`sidebar-link ${activeTab === "signin" ? "active" : ""}`}
                onClick={() => setActiveTab("signin")}
              >
                <span>Account Sign In</span>
              </button>
            )}
          </div>

          <div className="sidebar-divider" />
          <p className="sidebar-note">
            {auth.token
              ? `Authenticated session active for ${auth.user?.email}.`
              : "Sign in with your Student or TPO credentials to access live drive records."}
          </p>
        </aside>

        <main className="panel main-panel">
          {statusMessage && <div className="alert alert-success">{statusMessage}</div>}
          {errorMessage && <div className="alert alert-error">{errorMessage}</div>}

          {activeTab === "home" && (
            <section>
              <div className="section-header">
                <div>
                  <h2>Campus Placement Overview</h2>
                  <p>
                    Unified platform for placement drive schedules, eligibility verification, and
                    recruitment tracking.
                  </p>
                </div>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => setActiveTab(auth.token ? "records" : "signin")}
                >
                  {auth.token ? "Open Placement Records" : "Sign In to Portal"}
                </button>
              </div>

              <div className="hero-cards">
                <article className="info-tile">
                  <h3>Placement Records</h3>
                  <p>
                    Inspect upcoming, ongoing, and completed recruitment drives with package details,
                    branch eligibility, and minimum CGPA benchmarks.
                  </p>
                </article>
                <article className="info-tile">
                  <h3>Student Applications</h3>
                  <p>
                    Verify branch and CGPA eligibility automatically and track application progress
                    from submission through shortlisting and final selection.
                  </p>
                </article>
                <article className="info-tile">
                  <h3>TPO Administration</h3>
                  <p>
                    Publish new company drives, review candidate submissions, and update selection
                    statuses with role-protected controls.
                  </p>
                </article>
              </div>
            </section>
          )}

          {activeTab === "signin" && !auth.token && (
            <section>
              <div className="section-header">
                <div>
                  <h2>Portal Sign In</h2>
                  <p>Enter your registered institute email and password to continue.</p>
                </div>
              </div>

              <form onSubmit={handleLogin} className="auth-box">
                <div className="form-grid" style={{ gridTemplateColumns: "1fr" }}>
                  <input
                    className="input-field"
                    type="email"
                    placeholder="Institute Email (e.g. tpo@college.edu)"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                  <input
                    className="input-field"
                    type="password"
                    placeholder="Password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                  <button type="submit" className="btn btn-primary" disabled={loading}>
                    {loading ? "Signing In..." : "Sign In"}
                  </button>
                </div>
              </form>
            </section>
          )}

          {activeTab === "records" && (
            <section>
              <div className="section-header">
                <div>
                  <h2>Placement Records &amp; Drives</h2>
                  <p>Live recruitment drives, eligibility rules, and summary analytics.</p>
                </div>
                {auth.token && (
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => loadPortalData(auth.token)}
                  >
                    Refresh
                  </button>
                )}
              </div>

              {!auth.token ? (
                <div className="form-card">
                  <p style={{ margin: "0 0 12px" }}>
                    Authentication is required to view placement records and submit applications.
                  </p>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => setActiveTab("signin")}
                  >
                    Go to Sign In
                  </button>
                </div>
              ) : (
                <>
                  {summary && (
                    <div className="kpi-grid">
                      <div className="kpi-card">
                        <div className="kpi-label">Total Drives</div>
                        <div className="kpi-value">{summary.totalDrives}</div>
                      </div>
                      <div className="kpi-card">
                        <div className="kpi-label">Total Applications</div>
                        <div className="kpi-value">{summary.totalApplications}</div>
                      </div>
                      <div className="kpi-card">
                        <div className="kpi-label">Highest Package</div>
                        <div className="kpi-value">{summary.highestPackageLpa} LPA</div>
                      </div>
                      <div className="kpi-card">
                        <div className="kpi-label">Average Package</div>
                        <div className="kpi-value">{summary.avgPackageLpa} LPA</div>
                      </div>
                    </div>
                  )}

                  {auth.user?.role === "student" && (
                    <div className="form-card">
                      <h3>Your Academic Profile for Applications</h3>
                      <div className="form-grid">
                        <input
                          className="input-field"
                          type="text"
                          placeholder="Branch (e.g. CSE)"
                          value={applyForm.branch}
                          onChange={(e) =>
                            setApplyForm((prev) => ({ ...prev, branch: e.target.value }))
                          }
                        />
                        <input
                          className="input-field"
                          type="number"
                          step="0.01"
                          min="0"
                          max="10"
                          placeholder="Current CGPA (e.g. 8.4)"
                          value={applyForm.cgpa}
                          onChange={(e) =>
                            setApplyForm((prev) => ({ ...prev, cgpa: e.target.value }))
                          }
                        />
                      </div>
                    </div>
                  )}

                  {auth.user?.role === "tpo" && (
                    <form onSubmit={handleCreateDrive} className="form-card">
                      <h3>Publish New Placement Drive</h3>
                      <div className="form-grid">
                        <input
                          className="input-field"
                          type="text"
                          placeholder="Company Name"
                          value={newDrive.companyName}
                          onChange={(e) =>
                            setNewDrive((prev) => ({ ...prev, companyName: e.target.value }))
                          }
                          required
                        />
                        <input
                          className="input-field"
                          type="text"
                          placeholder="Role Title"
                          value={newDrive.roleTitle}
                          onChange={(e) =>
                            setNewDrive((prev) => ({ ...prev, roleTitle: e.target.value }))
                          }
                          required
                        />
                        <input
                          className="input-field"
                          type="number"
                          step="0.1"
                          min="0"
                          placeholder="Package (LPA)"
                          value={newDrive.packageLpa}
                          onChange={(e) =>
                            setNewDrive((prev) => ({ ...prev, packageLpa: e.target.value }))
                          }
                          required
                        />
                        <input
                          className="input-field"
                          type="number"
                          step="0.01"
                          min="0"
                          max="10"
                          placeholder="Minimum CGPA"
                          value={newDrive.minCgpa}
                          onChange={(e) =>
                            setNewDrive((prev) => ({ ...prev, minCgpa: e.target.value }))
                          }
                        />
                        <input
                          className="input-field"
                          type="text"
                          placeholder="Branches (e.g. CSE, IT, ENTC)"
                          value={newDrive.eligibleBranches}
                          onChange={(e) =>
                            setNewDrive((prev) => ({
                              ...prev,
                              eligibleBranches: e.target.value,
                            }))
                          }
                        />
                        <input
                          className="input-field"
                          type="date"
                          value={newDrive.driveDate}
                          onChange={(e) =>
                            setNewDrive((prev) => ({ ...prev, driveDate: e.target.value }))
                          }
                          required
                        />
                        <select
                          className="select-field"
                          value={newDrive.status}
                          onChange={(e) =>
                            setNewDrive((prev) => ({ ...prev, status: e.target.value }))
                          }
                        >
                          <option value="upcoming">Upcoming</option>
                          <option value="ongoing">Ongoing</option>
                          <option value="completed">Completed</option>
                        </select>
                        <button type="submit" className="btn btn-primary">
                          Create Drive
                        </button>
                      </div>
                    </form>
                  )}

                  <div className="toolbar">
                    <input
                      className="input-field"
                      type="text"
                      placeholder="Search by company, role, or branch..."
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                    />
                    <select
                      className="select-field"
                      value={statusFilter}
                      onChange={(e) => setStatusFilter(e.target.value)}
                    >
                      <option value="all">All Statuses</option>
                      <option value="upcoming">Upcoming</option>
                      <option value="ongoing">Ongoing</option>
                      <option value="completed">Completed</option>
                    </select>
                  </div>

                  {loading ? (
                    <p>Loading placement drives...</p>
                  ) : filteredDrives.length === 0 ? (
                    <p>No placement drives match your filter.</p>
                  ) : (
                    <div className="drives-grid">
                      {filteredDrives.map((drive) => {
                        const myApplication = (drive.applicants || []).find(
                          (app) => String(app.student) === currentUserId
                        );

                        return (
                          <article key={drive._id} className="drive-card">
                            <div className="drive-top">
                              <div>
                                <h3 className="drive-company">{drive.companyName}</h3>
                                <p className="drive-role">{drive.roleTitle}</p>
                              </div>
                              <span className={`badge badge-${drive.status}`}>
                                {drive.status}
                              </span>
                            </div>

                            <div className="drive-specs">
                              <span>
                                <strong>Package:</strong> {drive.packageLpa} LPA
                              </span>
                              <span>
                                <strong>Min CGPA:</strong> {drive.minCgpa}
                              </span>
                              <span>
                                <strong>Drive Date:</strong>{" "}
                                {new Date(drive.driveDate).toLocaleDateString("en-IN", {
                                  day: "2-digit",
                                  month: "short",
                                  year: "numeric",
                                })}
                              </span>
                              <span>
                                <strong>Applicants:</strong> {drive.applicants?.length || 0}
                              </span>
                            </div>

                            <div className="branch-tags">
                              {(drive.eligibleBranches || []).map((branch) => (
                                <span key={branch} className="branch-tag">
                                  {branch}
                                </span>
                              ))}
                            </div>

                            <div className="drive-footer">
                              {auth.user?.role === "student" && (
                                <>
                                  <span>
                                    {myApplication ? (
                                      <>
                                        Application Status:{" "}
                                        <strong>{myApplication.status.toUpperCase()}</strong>
                                      </>
                                    ) : (
                                      "Eligible students may apply directly."
                                    )}
                                  </span>
                                  <button
                                    type="button"
                                    className="btn btn-primary"
                                    disabled={Boolean(myApplication)}
                                    onClick={() => handleApply(drive._id)}
                                  >
                                    {myApplication ? "Applied" : "Apply Now"}
                                  </button>
                                </>
                              )}

                              {auth.user?.role === "tpo" && (
                                <>
                                  <span>Manage drive and candidate statuses</span>
                                  <button
                                    type="button"
                                    className="btn btn-danger"
                                    onClick={() => handleDeleteDrive(drive._id)}
                                  >
                                    Delete Drive
                                  </button>
                                </>
                              )}
                            </div>

                            {auth.user?.role === "tpo" &&
                              drive.applicants &&
                              drive.applicants.length > 0 && (
                                <div className="applicants-panel">
                                  <table className="applicants-table">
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
                                              <select
                                                className="select-field"
                                                style={{ padding: "5px 8px", maxWidth: "150px" }}
                                                value={app.status}
                                                onChange={(e) =>
                                                  handleApplicantStatusChange(
                                                    drive._id,
                                                    sid,
                                                    e.target.value
                                                  )
                                                }
                                              >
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
                          </article>
                        );
                      })}
                    </div>
                  )}
                </>
              )}
            </section>
          )}

          {activeTab === "contact" && (
            <section>
              <div className="section-header">
                <div>
                  <h2>Training &amp; Placement Cell</h2>
                  <p>Official campus recruitment contact details and office hours.</p>
                </div>
              </div>

              <div className="hero-cards">
                <article className="info-tile">
                  <h3>Campus Address</h3>
                  <p>
                    Tatyasaheb Kore Institute of Engineering and Technology (TKIET), Warananagar,
                    Tal. Panhala, Dist. Kolhapur, Maharashtra 416113.
                  </p>
                </article>
                <article className="info-tile">
                  <h3>TPO Desk</h3>
                  <p>
                    Email: placement@tkiet.edu
                    <br />
                    Hours: Monday – Saturday, 10:00 AM – 5:30 PM
                  </p>
                </article>
              </div>
            </section>
          )}
        </main>
      </div>
    </div>
  );
}
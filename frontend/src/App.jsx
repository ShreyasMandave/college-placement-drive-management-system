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

  // Views: "portal" | "login" | "register"
  const [view, setView] = useState("portal");
  const [activeTab, setActiveTab] = useState("home");
  const [driveFilter, setDriveFilter] = useState("all");
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [logoError, setLogoError] = useState(false);

  // Login form state
  const [loginForm, setLoginForm] = useState({ email: "", password: "" });

  // Registration form state
  const [regForm, setRegForm] = useState({
    name: "",
    prn: "",
    email: "",
    contactNumber: "",
    password: "",
    confirmPassword: "",
  });

  // Portal data state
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
      setView("portal");
      setActiveTab("records");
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
      setView("portal");
      setActiveTab("records");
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
    setActiveTab("home");
    setDriveFilter("all");
    setShowCreateForm(false);
    setStatusMessage("Signed out");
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

      await apiRequest("/placements", {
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
      await apiRequest(`/placements/${driveId}`, {
        method: "DELETE",
        token: auth.token,
      });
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

  if (view === "register" && !auth.token) {
    return (
      <div className="auth-stage">
        <div className="auth-card">
          <h2>Create an Account</h2>
          <p className="auth-subtext">Sign up to start your placement journey</p>

          {errorMessage && <div className="msg-err">{errorMessage}</div>}

          <form onSubmit={handleRegister} className="auth-inputs">
            <input
              className="auth-input"
              type="text"
              placeholder="Full Name"
              value={regForm.name}
              onChange={(e) => setRegForm((prev) => ({ ...prev, name: e.target.value }))}
              required
            />
            <input
              className="auth-input"
              type="text"
              placeholder="Permanent register Number (PRN)"
              value={regForm.prn}
              onChange={(e) => setRegForm((prev) => ({ ...prev, prn: e.target.value }))}
              required
            />
            <input
              className="auth-input"
              type="email"
              placeholder="Email"
              value={regForm.email}
              onChange={(e) => setRegForm((prev) => ({ ...prev, email: e.target.value }))}
              required
            />
            <input
              className="auth-input"
              type="tel"
              placeholder="Contact Number"
              value={regForm.contactNumber}
              onChange={(e) =>
                setRegForm((prev) => ({ ...prev, contactNumber: e.target.value }))
              }
              required
            />
            <input
              className="auth-input"
              type="password"
              placeholder="Create Password"
              value={regForm.password}
              onChange={(e) => setRegForm((prev) => ({ ...prev, password: e.target.value }))}
              required
            />
            <input
              className="auth-input"
              type="password"
              placeholder="Confirm Password"
              value={regForm.confirmPassword}
              onChange={(e) =>
                setRegForm((prev) => ({ ...prev, confirmPassword: e.target.value }))
              }
              required
            />
            <button type="submit" className="auth-submit" disabled={loading}>
              {loading ? "Creating Account..." : "Sign Up"}
            </button>
          </form>

          <div className="auth-links">
            <span>
              Already have an account?{" "}
              <button
                type="button"
                className="link-btn"
                onClick={() => {
                  setErrorMessage("");
                  setView("login");
                }}
              >
                Sign In
              </button>
            </span>
            <button
              type="button"
              className="link-btn"
              onClick={() => {
                setErrorMessage("");
                setView("portal");
              }}
            >
              Back to Portal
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
            <input
              className="auth-input"
              type="email"
              placeholder="Email"
              value={loginForm.email}
              onChange={(e) => setLoginForm((prev) => ({ ...prev, email: e.target.value }))}
              required
            />
            <input
              className="auth-input"
              type="password"
              placeholder="Password"
              value={loginForm.password}
              onChange={(e) => setLoginForm((prev) => ({ ...prev, password: e.target.value }))}
              required
            />
            <button type="submit" className="auth-submit" disabled={loading}>
              {loading ? "Signing In..." : "Sign In"}
            </button>
          </form>

          <div className="auth-links">
            <span>
              Don&apos;t have an account?{" "}
              <button
                type="button"
                className="link-btn"
                onClick={() => {
                  setErrorMessage("");
                  setView("register");
                }}
              >
                Sign Up
              </button>
            </span>
            <button
              type="button"
              className="link-btn"
              onClick={() => {
                setErrorMessage("");
                setView("portal");
              }}
            >
              Back to Portal
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="tkiet-shell">
      {/* Upper Header Div: Only Logo & Institute Name */}
      <header className="tkiet-header">
        <div className="tkiet-logo">
          {!logoError ? (
            <img
              src="/tkiet-logo.jpg"
              alt="TKIET Logo"
              onError={() => setLogoError(true)}
            />
          ) : (
            <span className="tkiet-logo-fallback">TKIET</span>
          )}
        </div>

        <div className="tkiet-header-body">
          <h1 style={{ margin: 0 }}>
            Tatyasaheb Kore Institute of Engineering and Technology
          </h1>
        </div>
      </header>

      {/* Two-Column Workspace: Left Navigation Sidebar + Main Content */}
      <div className="tkiet-workspace">
        <aside className="tkiet-card">
          <h2 className="sidebar-title">Menu</h2>
          <div className="sidebar-menu">
            <button
              type="button"
              className={`sidebar-item ${activeTab === "home" ? "active" : ""}`}
              onClick={() => setActiveTab("home")}
            >
              Home
            </button>
            <button
              type="button"
              className={`sidebar-item ${activeTab === "records" ? "active" : ""}`}
              onClick={() => setActiveTab("records")}
            >
              Records
            </button>
            <button
              type="button"
              className={`sidebar-item ${activeTab === "contact" ? "active" : ""}`}
              onClick={() => setActiveTab("contact")}
            >
              Contact Us
            </button>

            {auth.token ? (
              <button type="button" className="sidebar-item" onClick={handleLogout}>
                Sign Out
              </button>
            ) : (
              <>
                <button
                  type="button"
                  className="sidebar-item"
                  onClick={() => {
                    setErrorMessage("");
                    setView("login");
                  }}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  className="sidebar-item"
                  onClick={() => {
                    setErrorMessage("");
                    setView("register");
                  }}
                >
                  Register
                </button>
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
                  <button
                    type="button"
                    className={`sidebar-item ${showCreateForm ? "active" : ""}`}
                    onClick={() => {
                      setActiveTab("records");
                      setShowCreateForm((prev) => !prev);
                    }}
                  >
                    {showCreateForm ? "Close Drive Form" : "+ Publish New Drive"}
                  </button>
                )}

                {[
                  { id: "all", label: "All Drives" },
                  { id: "upcoming", label: "Upcoming" },
                  { id: "ongoing", label: "Ongoing" },
                  ...(auth.user?.role === "student"
                    ? [{ id: "applied", label: "My Applications" }]
                    : [{ id: "completed", label: "Completed" }]),
                ].map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={`sidebar-item ${
                      !showCreateForm && driveFilter === item.id ? "active" : ""
                    }`}
                    onClick={() => {
                      setActiveTab("records");
                      setDriveFilter(item.id);
                    }}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </>
          )}

          {auth.user?.role === "student" && (
            <>
              <h2 className="sidebar-title" style={{ marginTop: "22px" }}>
                My Eligibility
              </h2>
              <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                <input
                  className="auth-input"
                  type="text"
                  placeholder="Branch (e.g. CSE)"
                  value={applyForm.branch}
                  onChange={(e) =>
                    setApplyForm((prev) => ({ ...prev, branch: e.target.value }))
                  }
                />
                <input
                  className="auth-input"
                  type="number"
                  step="0.01"
                  min="0"
                  max="10"
                  placeholder="CGPA (e.g. 8.4)"
                  value={applyForm.cgpa}
                  onChange={(e) =>
                    setApplyForm((prev) => ({ ...prev, cgpa: e.target.value }))
                  }
                />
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
              <p>
                View active recruitment drives, check CGPA and branch eligibility, submit
                applications, and track placement statistics.
              </p>
              {!auth.token ? (
                <div style={{ display: "flex", gap: "10px", marginTop: "14px" }}>
                  <button
                    type="button"
                    className="action-btn"
                    onClick={() => setView("login")}
                  >
                    Sign In
                  </button>
                  <button
                    type="button"
                    className="tkiet-pill"
                    onClick={() => setView("register")}
                  >
                    Create Account
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  className="action-btn"
                  onClick={() => setActiveTab("records")}
                >
                  Open Placement Records
                </button>
              )}
            </section>
          )}

          {activeTab === "records" && (
            <section>
              <h2>Placement Records</h2>
              {!auth.token ? (
                <p>
                  Please{" "}
                  <button type="button" className="link-btn" onClick={() => setView("login")}>
                    Sign In
                  </button>{" "}
                  or{" "}
                  <button type="button" className="link-btn" onClick={() => setView("register")}>
                    Create an Account
                  </button>{" "}
                  to view placement drives.
                </p>
              ) : (
                <>
                  {summary && (
                    <div className="kpi-strip">
                      <div className="kpi-tile">
                        <span>Total Drives</span>
                        <strong>{summary.totalDrives}</strong>
                      </div>
                      <div className="kpi-tile">
                        <span>Applications</span>
                        <strong>{summary.totalApplications}</strong>
                      </div>
                      <div className="kpi-tile">
                        <span>Highest Package</span>
                        <strong>{summary.highestPackageLpa} LPA</strong>
                      </div>
                      <div className="kpi-tile">
                        <span>Average Package</span>
                        <strong>{summary.avgPackageLpa} LPA</strong>
                      </div>
                    </div>
                  )}

                  {auth.user?.role === "tpo" && showCreateForm && (
                    <form onSubmit={handleCreateDrive} className="inline-grid">
                      <input
                        className="auth-input"
                        type="text"
                        placeholder="Company Name"
                        value={newDrive.companyName}
                        onChange={(e) =>
                          setNewDrive((prev) => ({ ...prev, companyName: e.target.value }))
                        }
                        required
                      />
                      <input
                        className="auth-input"
                        type="text"
                        placeholder="Role Title"
                        value={newDrive.roleTitle}
                        onChange={(e) =>
                          setNewDrive((prev) => ({ ...prev, roleTitle: e.target.value }))
                        }
                        required
                      />
                      <input
                        className="auth-input"
                        type="number"
                        step="0.1"
                        placeholder="Package (LPA)"
                        value={newDrive.packageLpa}
                        onChange={(e) =>
                          setNewDrive((prev) => ({ ...prev, packageLpa: e.target.value }))
                        }
                        required
                      />
                      <input
                        className="auth-input"
                        type="number"
                        step="0.01"
                        placeholder="Minimum CGPA"
                        value={newDrive.minCgpa}
                        onChange={(e) =>
                          setNewDrive((prev) => ({ ...prev, minCgpa: e.target.value }))
                        }
                      />
                      <input
                        className="auth-input"
                        type="text"
                        placeholder="Branches (CSE, IT, ENTC)"
                        value={newDrive.eligibleBranches}
                        onChange={(e) =>
                          setNewDrive((prev) => ({
                            ...prev,
                            eligibleBranches: e.target.value,
                          }))
                        }
                      />
                      <input
                        className="auth-input"
                        type="date"
                        value={newDrive.driveDate}
                        onChange={(e) =>
                          setNewDrive((prev) => ({ ...prev, driveDate: e.target.value }))
                        }
                        required
                      />
                      <select
                        className="auth-input"
                        value={newDrive.status}
                        onChange={(e) =>
                          setNewDrive((prev) => ({ ...prev, status: e.target.value }))
                        }
                      >
                        <option value="upcoming">Upcoming</option>
                        <option value="ongoing">Ongoing</option>
                        <option value="completed">Completed</option>
                      </select>
                      <button type="submit" className="action-btn">
                        Add Drive
                      </button>
                    </form>
                  )}

                  {loading ? (
                    <p>Loading drives...</p>
                  ) : filteredDrives.length === 0 ? (
                    <p>No drives found for the selected filter.</p>
                  ) : (
                    filteredDrives.map((drive) => {
                      const myApp = (drive.applicants || []).find(
                        (app) => String(app.student) === currentUserId
                      );

                      return (
                        <article key={drive._id} className="drive-box">
                          <div className="drive-box-top">
                            <h3>
                              {drive.companyName} — {drive.roleTitle}
                            </h3>
                            <span className="status-tag">{drive.status}</span>
                          </div>
                          <p style={{ margin: "0 0 8px", color: "#475569", fontSize: "0.92rem" }}>
                            Package: <strong>{drive.packageLpa} LPA</strong> | Min CGPA:{" "}
                            <strong>{drive.minCgpa}</strong> | Branches:{" "}
                            {(drive.eligibleBranches || []).join(", ")}
                          </p>
                          <p style={{ margin: "0 0 12px", color: "#475569", fontSize: "0.9rem" }}>
                            Drive Date: {new Date(drive.driveDate).toLocaleDateString()} | Applicants:{" "}
                            {drive.applicants?.length || 0}
                          </p>

                          {auth.user?.role === "student" && (
                            <button
                              type="button"
                              className="action-btn"
                              disabled={Boolean(myApp)}
                              onClick={() => handleApply(drive._id)}
                            >
                              {myApp ? `Applied (${myApp.status})` : "Apply Now"}
                            </button>
                          )}

                          {auth.user?.role === "tpo" && (
                            <>
                              <button
                                type="button"
                                className="danger-btn"
                                onClick={() => handleDeleteDrive(drive._id)}
                              >
                                Delete Drive
                              </button>

                              {drive.applicants && drive.applicants.length > 0 && (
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
                                            <select
                                              className="auth-input"
                                              style={{ height: "34px", maxWidth: "150px" }}
                                              value={app.status}
                                              onChange={(e) =>
                                                handleApplicantStatus(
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
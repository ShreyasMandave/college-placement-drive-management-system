import { useEffect, useState } from "react";
import { apiRequest } from "./api";

const STORAGE_KEY = "placement_portal_auth";

export default function App() {
  const [auth, setAuth] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY)) || { token: "", user: null };
    } catch {
      return { token: "", user: null };
    }
  });

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [drives, setDrives] = useState([]);
  const [summary, setSummary] = useState(null);
  const [applyForm, setApplyForm] = useState({ branch: "CSE", cgpa: "8.0" });
  const [statusMessage, setStatusMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [loading, setLoading] = useState(false);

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
      setStatusMessage(`Signed in as ${data.user.name} (${data.user.role})`);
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
    setStatusMessage("");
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

  if (!auth.token) {
    return (
      <main className="auth-container">
        <h1>College Placement Portal</h1>
        <form onSubmit={handleLogin} className="auth-form">
          <input
            type="email"
            placeholder="College email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
          <input
            type="password"
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
          <button type="submit" disabled={loading}>
            {loading ? "Signing in..." : "Login"}
          </button>
        </form>
        {errorMessage && <p className="error-text">{errorMessage}</p>}
      </main>
    );
  }

  return (
    <main className="portal-container">
      <header className="portal-header">
        <div>
          <h1>Placement Drives</h1>
          <p>
            {auth.user?.name} — <strong>{auth.user?.role?.toUpperCase()}</strong>
          </p>
        </div>
        <button type="button" onClick={handleLogout}>
          Logout
        </button>
      </header>

      {statusMessage && <p className="status-text">{statusMessage}</p>}
      {errorMessage && <p className="error-text">{errorMessage}</p>}

      {summary && (
        <section className="summary-strip">
          <div>Total Drives: <strong>{summary.totalDrives}</strong></div>
          <div>Applications: <strong>{summary.totalApplications}</strong></div>
          <div>Highest Package: <strong>{summary.highestPackageLpa} LPA</strong></div>
          <div>Average Package: <strong>{summary.avgPackageLpa} LPA</strong></div>
        </section>
      )}

      {auth.user?.role === "student" && (
        <section className="apply-defaults">
          <input
            type="text"
            placeholder="Branch (e.g. CSE)"
            value={applyForm.branch}
            onChange={(e) => setApplyForm((prev) => ({ ...prev, branch: e.target.value }))}
          />
          <input
            type="number"
            step="0.01"
            min="0"
            max="10"
            placeholder="CGPA (e.g. 8.4)"
            value={applyForm.cgpa}
            onChange={(e) => setApplyForm((prev) => ({ ...prev, cgpa: e.target.value }))}
          />
        </section>
      )}

      {loading ? (
        <p>Loading drives...</p>
      ) : (
        <section className="drives-list">
          {drives.map((drive) => {
            const hasApplied = drive.applicants?.some(
              (app) => String(app.student) === String(auth.user?.id || auth.user?._id)
            );

            return (
              <article key={drive._id} className="drive-card">
                <h2>{drive.companyName}</h2>
                <p>Role: {drive.roleTitle}</p>
                <p>Package: {drive.packageLpa} LPA | Min CGPA: {drive.minCgpa}</p>
                <p>Branches: {(drive.eligibleBranches || []).join(", ")}</p>
                <p>
                  Date: {new Date(drive.driveDate).toLocaleDateString()} | Status: {drive.status}
                </p>
                <p>Applicants: {drive.applicants?.length || 0}</p>

                {auth.user?.role === "student" && (
                  <button
                    type="button"
                    disabled={hasApplied}
                    onClick={() => handleApply(drive._id)}
                  >
                    {hasApplied ? "Applied" : "Apply Now"}
                  </button>
                )}
              </article>
            );
          })}
        </section>
      )}
    </main>
  );
}
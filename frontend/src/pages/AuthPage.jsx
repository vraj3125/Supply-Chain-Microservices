import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import {
  loginUser,
  signupUser,
  parseUserLoginResponse,
} from "../services/userService";
import {
  loginSupplier,
  signupSupplier,
  parseSupplierLoginResponse,
} from "../services/supplierService";

const blueprints = {
  user: {
    login: {
      title: "User Login",
      subtitle: "Authenticate via /user/login (rate limited).",
      fields: [
        { name: "email", label: "Email", type: "email" },
        { name: "password", label: "Password", type: "password" },
      ],
      initial: {
        email: "",
        password: "",
      },
    },
    signup: {
      title: "Create User",
      subtitle: "Registers via /user/signup and triggers OTP generation.",
      fields: [
        { name: "username", label: "Full name" },
        { name: "email", label: "Email", type: "email" },
        { name: "phonenumber", label: "Phone number" },
        { name: "type", label: "Business type" },
        { name: "imageUrl", label: "Avatar URL (optional)", optional: true },
        { name: "password", label: "Password", type: "password" },
        {
          name: "confirmPassword",
          label: "Confirm Password",
          type: "password",
        },
      ],
      initial: {
        username: "",
        email: "",
        phonenumber: "",
        type: "Buyer",
        imageUrl: "",
        password: "",
        confirmPassword: "",
      },
    },
  },
  supplier: {
    login: {
      title: "Supplier Login",
      subtitle: "Uses /supplier/login with shared gateway tokenization.",
      fields: [
        { name: "email", label: "Email", type: "email" },
        { name: "password", label: "Password", type: "password" },
      ],
      initial: {
        email: "",
        password: "",
      },
    },
    signup: {
      title: "Onboard Supplier",
      subtitle: "Covers KYC, banking and address data required by backend.",
      fields: [
        { name: "supplierName", label: "Supplier name" },
        { name: "businessName", label: "Business name" },
        { name: "email", label: "Email", type: "email" },
        { name: "phoneNumber", label: "Phone number" },
        { name: "panNumber", label: "PAN number" },
        { name: "gstNumber", label: "GST number" },
        { name: "imageUrl", label: "Logo URL (optional)", optional: true },
        { name: "password", label: "Password", type: "password" },
        {
          name: "confirmPassword",
          label: "Confirm Password",
          type: "password",
        },
        { name: "address.address", label: "Street address" },
        { name: "address.city", label: "City" },
        { name: "address.state", label: "State" },
        { name: "address.pincode", label: "PIN code" },
        { name: "accountHolderName", label: "Account holder name" },
        { name: "accountNumber", label: "Account number" },
        {
          name: "confirmAccountNumber",
          label: "Confirm account number",
        },
        { name: "ifscCode", label: "IFSC code" },
      ],
      initial: {
        supplierName: "",
        businessName: "",
        email: "",
        phoneNumber: "",
        type: "Supplier",
        panNumber: "",
        gstNumber: "",
        address: {
          address: "",
          city: "",
          state: "",
          pincode: "",
        },
        accountHolderName: "",
        accountNumber: "",
        confirmAccountNumber: "",
        ifscCode: "",
        password: "",
        confirmPassword: "",
        imageUrl: "",
        termsAndConditionsAccepted: true,
      },
    },
  },
};

const clone = (value) => JSON.parse(JSON.stringify(value));

const AuthPage = () => {
  const params = useParams();
  const role = params.role === "supplier" ? "supplier" : "user";
  const mode = params.mode === "signup" ? "signup" : "login";

  const config = blueprints[role][mode];
  const [formData, setFormData] = useState(() => clone(config.initial));
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState("");
  const navigate = useNavigate();
  const { login } = useAuth();

  useEffect(() => {
    setFormData(clone(config.initial));
    setFeedback("");
  }, [role, mode, config]);

  const handleChange = (name, value) => {
    if (name.includes(".")) {
      const [parent, child] = name.split(".");
      setFormData((prev) => ({
        ...prev,
        [parent]: {
          ...prev[parent],
          [child]: value,
        },
      }));
    } else {
      setFormData((prev) => ({ ...prev, [name]: value }));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setFeedback("");
    try {
      if (mode === "login") {
        if (role === "supplier") {
          const { data } = await loginSupplier(formData);
          login("supplier", parseSupplierLoginResponse(data));
          navigate("/supplier/console", { replace: true });
        } else {
          const { data } = await loginUser(formData);
          login("user", parseUserLoginResponse(data));
          navigate("/dashboard", { replace: true });
        }
      } else {
        if (role === "supplier") {
          await signupSupplier(formData);
          setFeedback("Supplier registered. Complete OTP verification via backend email service.");
        } else {
          await signupUser(formData);
          setFeedback("User registered successfully. Check your inbox for OTP.");
        }
      }
    } catch (err) {
      setFeedback(err.message || "Request failed");
    } finally {
      setLoading(false);
    }
  };

  const toggleMode = () => {
    navigate(`/auth/${role}/${mode === "login" ? "signup" : "login"}`);
  };

  const toggleRole = () => {
    navigate(`/auth/${role === "user" ? "supplier" : "user"}/${mode}`);
  };

  return (
    <div className="grid" style={{ gap: 24 }}>
      <div className="card">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div>
            <p className="pill info" style={{ width: "fit-content" }}>
              {role === "supplier" ? "Supplier Service" : "User Service"}
            </p>
            <h2 style={{ margin: "8px 0" }}>{config.title}</h2>
            <p style={{ margin: 0, color: "#94a3b8" }}>{config.subtitle}</p>
          </div>
          <div style={{ display: "flex", gap: 12 }}>
            <button className="btn btn-secondary" onClick={toggleRole}>
              Switch to {role === "supplier" ? "User" : "Supplier"}
            </button>
            <button className="btn btn-primary" onClick={toggleMode}>
              {mode === "login" ? "Need an account?" : "Already registered?"}
            </button>
          </div>
        </div>

        <form
          onSubmit={handleSubmit}
          style={{ display: "grid", gap: 16, marginTop: 24 }}
        >
          {config.fields.map((field) => (
            <label key={field.name} className="input-group">
              <span>{field.label}</span>
              <input
                type={field.type || "text"}
                value={
                  field.name.includes(".")
                    ? formData[field.name.split(".")[0]]?.[
                        field.name.split(".")[1]
                      ] || ""
                    : formData[field.name] ?? ""
                }
                onChange={(e) => handleChange(field.name, e.target.value)}
                required={!field.optional}
              />
            </label>
          ))}

          {role === "supplier" && mode === "signup" && (
            <label style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <input
                type="checkbox"
                checked={formData.termsAndConditionsAccepted}
                onChange={(e) =>
                  setFormData((prev) => ({
                    ...prev,
                    termsAndConditionsAccepted: e.target.checked,
                  }))
                }
                required
              />
              I agree to the supplier onboarding terms.
            </label>
          )}

          {feedback && (
            <div
              className="inline-alert"
              style={{
                background:
                  feedback.includes("success") || feedback.includes("registered")
                    ? "rgba(16, 185, 129, 0.15)"
                    : undefined,
                color:
                  feedback.includes("success") || feedback.includes("registered")
                    ? "#065f46"
                    : undefined,
                borderColor:
                  feedback.includes("success") || feedback.includes("registered")
                    ? "rgba(16, 185, 129, 0.3)"
                    : undefined,
              }}
            >
              {feedback}
            </div>
          )}

          <button className="btn btn-primary" disabled={loading}>
            {loading ? "Processing..." : mode === "login" ? "Login" : "Create account"}
          </button>
        </form>
      </div>
    </div>
  );
};

export default AuthPage;


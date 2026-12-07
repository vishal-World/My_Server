import jwt from "jsonwebtoken";

function authMiddleware(req, res, next) {
    const token = req.headers?.authorization?.split(" ")[1];
    if (!token) {
        return res.status(401).json({ message: "No token provided" });
    }

    try {
        let decoded = jwt.verify(token, process.env.JWT_SECRET);
        req.user = decoded;
        console.log("Auth middleware called");
        console.log("Token:", decoded);
        next();
    } catch (error) {
        return res.status(401).json({ message: "Invalid token" });
    }

}

function role(userRole) {
    return (req, res, next) => {
        console.log(userRole);
        if (!userRole.includes(req.user.role)) {
            return res.status(403).json({ message: "Access denied" });
        }
        next(); 
    }
}

export {authMiddleware, role};
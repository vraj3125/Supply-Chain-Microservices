import jwt from 'jsonwebtoken';
import axios from 'axios';

export const authenticateUser = async (req, res, next) => {
    try{
         const token = req.params.token || req.header("Authorization").replace("Bearer ", "");
        if (!token) {
            return res.status(401).json({ success: false, message: "Access denied. No token provided." });
        }

        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        if (!decoded?.email) {
            return res.status(401).json({ success: false, message: "Invalid token." });
        }

        const response = await axios.get(
            `${process.env.BASE_URL}/user/profile`,
            {
                headers: {
                 Authorization: `Bearer ${token}`,
                }
            }
        );

        const user = response.data.user;

        if(!user){
            return res.status(401).json({
                success:false,
                message: 'Unauthorized'
            });
        }

        req.user = user;

        next();

    }catch(error){
        console.error("Authentication error:", error);
        res.status(401).json({ success: false, message: "Unauthorized access." });

    }
}
const express=require('express'); const router=express.Router();
const c=require('../controllers/productController');
const auth=require('../middlewares/authMiddleware');
const admin=(req,res,next)=>{const role=req.user?.role||req.user?.Role;if(String(role).toLowerCase()!=='admin')return res.status(403).json({success:false,message:'Không có quyền quản trị'});next();};
router.get('/',c.getAllProducts); router.get('/:id',c.getProductById);
router.post('/',auth,admin,c.createProduct); router.post('/:id/variants',auth,admin,c.addProductVariants); router.put('/:id',auth,admin,c.updateProduct); router.delete('/:id',auth,admin,c.deleteProduct);
module.exports=router;

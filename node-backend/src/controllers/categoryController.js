const mongoose = require('mongoose');
const Category = require('../models/categorySchema');
const VectorChunk = require('../models/vectorChunk');

// 1. Create Category (duplicate check for the logged-in user)
const createCategory = async (req, res) => {
    try {
        const userId = req.user?.userId || req.user?._id || req.user?.id;
        const { categoryName } = req.body;

        if (!userId) {
            return res.status(401).json({
                success: false,
                message: 'Unauthorized user.',
                error: 'Unauthorized user.'
            });
        }

        if (typeof categoryName !== 'string' || !categoryName.trim()) {
            return res.status(400).json({
                success: false,
                message: 'Category name is required.',
                error: 'Category name is required.'
            });
        }

        const trimmedName = categoryName.trim();

        // Check duplicate category for the same user
        const existingCategory = await Category.findOne({
            userId,
            categoryName: trimmedName
        }).lean();

        if (existingCategory) {
            const message = 'Category with this name already exists for this user.';

            return res.status(409).json({
                success: false,
                message,
                error: message
            });
        }

        // Create new category
        const newCategory = await Category.create({
            userId,
            categoryName: trimmedName
        });

        // Send only frontend-usable category data
        const category = {
            _id: newCategory._id,
            categoryName: newCategory.categoryName,
            createdAt: newCategory.createdAt
        };

        return res.status(201).json({
            success: true,
            message: 'Category created successfully!',
            category
        });

    } catch (error) {
        console.error('Create Category Error:', error);

        return res.status(500).json({
            success: false,
            message: 'Internal server error while creating category.',
            error: 'Internal server error while creating category.'
        });
    }
};

// 2. Get All Categories for Logged-in User
const getUserCategories = async (req, res) => {
    try {
        const userId = req.user?.userId || req.user?._id || req.user?.id;

        if (!userId) {
            return res.status(401).json({
                success: false,
                message: 'Unauthorized user.',
                error: 'Unauthorized user.'
            });
        }

        const categories = await Category.find({ userId })
            .select('_id categoryName createdAt')
            .sort({ createdAt: -1 })
            .lean();

        return res.status(200).json({
            success: true,
            message: 'Categories fetched successfully.',
            categories
        });

    } catch (error) {
        console.error('Get Categories Error:', error);

        return res.status(500).json({
            success: false,
            message: 'Internal server error while fetching categories.',
            error: 'Internal server error while fetching categories.'
        });
    }
};

// 3. Delete Category and its associated VectorChunks
const deleteCategory = async (req, res) => {
    try {
        const { categoryId } = req.params;
        const userId = req.user?.userId || req.user?._id || req.user?.id;

        if (!userId) {
            return res.status(401).json({
                success: false,
                message: 'Unauthorized user.'
            });
        }

        if (!categoryId || !mongoose.Types.ObjectId.isValid(categoryId)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid categoryId.'
            });
        }

        const userObjId = mongoose.Types.ObjectId.isValid(userId)
            ? new mongoose.Types.ObjectId(userId)
            : userId;
        const categoryObjId = new mongoose.Types.ObjectId(categoryId);

        // 1. Check karein ki category exist karti hai aur isi user ki hai
        const category = await Category.findOne({
            _id: categoryObjId,
            userId: userObjId
        });

        if (!category) {
            return res.status(404).json({
                success: false,
                message: 'Category not found or you do not have permission to delete it.'
            });
        }

        // 2. Is category aur user ke saare saved VectorChunks delete karein
        const chunkDeleteResult = await VectorChunk.deleteMany({
            $or: [
                { userId: userObjId, categoryId: categoryObjId },
                { userId: String(userId), categoryId: String(categoryId) }
            ]
        });

        // 3. Category document delete karein
        await Category.deleteOne({
            _id: categoryObjId,
            userId: userObjId
        });

        console.log(
            `[Category Delete] Category ${categoryId} deleted along with ${chunkDeleteResult.deletedCount} vector chunk(s).`
        );

        return res.status(200).json({
            success: true,
            message: 'Category and all associated knowledge chunks deleted successfully.',
            deletedChunksCount: chunkDeleteResult.deletedCount
        });
    } catch (error) {
        console.error('[Category Delete Error]:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to delete category.',
            error: error.message
        });
    }
};

module.exports = {
    createCategory,
    getUserCategories,
    deleteCategory
};